import { extract } from "../extract"
import {
  type Source,
  type Intent,
  type Actor,
  type State,
  type Values,
  type Section,
  fields,
  label,
  display,
  timeLabel,
  sections,
  courseId,
  sourceId,
  selections,
  slot,
} from "../core/model"
import { summary, check, visible, statusText, scopeNote } from "../core/read"
import { preview, RuleError, stale } from "../core/write"
import { Ledger } from "../store/postgres"
import { settings, identify, api, type Settings, type DiscordApi } from "./config"
import type { Handler, Input, Message, Reply, Modal } from "./http"

export const commands = ["Check with Canon", "Preview update", "Flag discrepancy", "Resolve discrepancy"]
const actions: Record<string, Intent> = {
  "Preview update": "publish",
  "Flag discrepancy": "flag",
  "Resolve discrepancy": "resolve",
}
const now = () => new Date().toISOString()
const safe = (s: string) => s.replace(/[\x00-\x1f`\\*_{}\[\]()<>~|@#]/g, " ")
function target(i: Input) {
  const id = i.data?.target_id
  const m = id ? i.data?.resolved?.messages?.[id] : undefined
  return m && m.id === id && m.channel_id === i.channel_id ? m : undefined
}
function button(label: string, custom_id: string, style = 2) {
  return { type: 2, style, label, custom_id }
}
function row(...components: unknown[]) {
  return { type: 1, components }
}
function item(label: string, key: string, value = "", required = false) {
  return {
    type: 18,
    label,
    component: {
      type: 4,
      custom_id: key,
      style: 1,
      required,
      max_length: key === "reason" ? 300 : 80,
      ...(value ? { value: value.slice(0, 80) } : {}),
    },
  }
}
function editModal(i: Input, c: Settings): Modal | undefined {
  const m = target(i),
    name = i.data?.name ?? "",
    intent = actions[name]
  if (
    !c.writes ||
    !m ||
    !intent ||
    !Object.hasOwn(actions, name) ||
    m.author.id !== i.member?.user.id ||
    !i.member ||
    identify(c, i.member).role === "Student" ||
    m.message_snapshots?.length
  )
    return
  const parsed = extract(m.content)
  const version = Date.parse(m.edited_timestamp || m.timestamp)
  return {
    title: "CS101 midterm · Jan 15 · UTC+8",
    custom_id: ["edit", intent, m.id, String(version), m.author.id].join(":"),
    components: [
      item("Section · A, B or AB", "section", parsed.scope.join(""), true),
      item("Time · HH:mm (blank skips)", "time", parsed.values.time),
      item("Room · blank skips, CLEAR removes", "room", parsed.values.room),
      item("Materials · blank skips, CLEAR removes", "bring", parsed.values.bring),
      ...(intent === "publish" ? [] : [item("Reason · review before submitting", "reason", "", true)]),
    ],
  }
}
export function asSource(c: Settings, m: Message, author: Actor | null, state: State): Source {
  if (m.channel_id !== c.course.channel) throw new RuleError("Wrong channel.")
  const ref = m.message_reference,
    snap = m.message_snapshots?.[0]?.message
  const forward = !!snap || ref?.type === 1
  const version = m.edited_timestamp || m.timestamp
  const source: Source = {
    id: m.id,
    version,
    author: forward || m.author.bot ? null : author,
    text: forward ? (snap?.content ?? "") : m.content,
    kind: forward ? "forward" : "official",
    sent: version,
    received: now(),
    channel: c.course.channel,
    courseId: courseId(c.course),
    audience: sections,
    url: "https://discord.com/channels/" + c.course.space + "/" + c.course.channel + "/" + m.id,
  }
  // A snapshot has no authenticated author. Verify all reference coordinates and the exact version.
  if (
    snap &&
    ref?.type === 1 &&
    ref.channel_id === source.channel &&
    (!ref.guild_id || ref.guild_id === c.course.space)
  ) {
    const original = state.log.find(
      (r) =>
        r.source.kind === "official" &&
        r.source.id === ref.message_id &&
        r.source.channel === ref.channel_id &&
        r.source.text === snap.content &&
        r.source.version === (snap.edited_timestamp || snap.timestamp),
    )
    if (original) source.reference = sourceId(original.source)
  }
  return source
}
function render(s: State, src: Source, section: Section): Reply {
  const lines = ["**" + s.course.label + " · " + s.course.date + " · UTC+8 · Section " + section + "**"]
  for (const r of check(s, src, section)) {
    const evidence = [r.current, ...r.options]
      .map((p) => {
        if (!p) return ""
        const ref = p.record.source
        const text = safe(display(p.entry.value))
        const shown = ref.url && visible(p, [section]) ? "[" + text + "](" + ref.url + ")" : text
        return (
          shown +
          " · " +
          p.record.actor.role +
          " · " +
          timeLabel(p.record.confirmed) +
          (p.entry.manual ? " · manual" : "")
        )
      })
      .filter(Boolean)
      .join(" vs ")
    lines.push(
      "**" +
        label[r.field] +
        "** · " +
        statusText[r.status] +
        (r.claim ? " · " + safe(r.claim) : "") +
        "\n" +
        evidence,
    )
    if (r.status === "hold") lines.push("Ask the course lead. Neither time is confirmed.")
    if (r.status === "unconfirmed") lines.push("Ask the publisher to confirm this change.")
  }
  lines.push(scopeNote)
  const content = lines.join("\n")
  return {
    content:
      content.length > 1950
        ? "Several sources require review. Check the original notices with the course lead."
        : content,
  }
}

type Store = Pick<Ledger, "get" | "save" | "draft" | "find">
export function handler(
  c: Settings = settings(),
  remote: DiscordApi = api(c),
  store: Store = new Ledger(c.course),
): Handler {
  async function work(i: Input): Promise<Reply> {
    if (
      !i.member ||
      !c.app ||
      !c.course.space ||
      !c.course.channel ||
      i.application_id !== c.app ||
      i.channel_id !== c.course.channel ||
      i.guild_id !== c.course.space
    )
      throw new RuleError("Use the authorized course channel.")
    const who = identify(c, i.member),
      uid = who.id,
      data = i.data
    const [step, action, id, stamp, owner] = data?.custom_id?.split(":") ?? []
    if (i.type === 2) {
      const m = target(i)
      if (!m) throw new RuleError("Select an accessible original message.")
      if (data?.name === commands[0])
        return {
          content:
            "CS101 midterm · 15 Jan 2027 · UTC+8. Choose your section. This check is private and read-only.",
          components: [
            row(...sections.map((s) => button("Section " + s, ["see", s, m.id, "0", uid].join(":"), 1))),
          ],
        }
      throw new RuleError(
        c.writes
          ? "Select your own authorized original notice."
          : "Publishing is disabled. Check with Canon is read-only.",
      )
    }
    if (owner !== uid || !id) throw new RuleError("Use your own current interaction.")
    if (i.type === 3 && step === "see" && (action === "A" || action === "B")) {
      const [state, msg] = await Promise.all([store.get(), remote.message(id)])
      if (msg.id !== id || (!msg.content && !msg.message_snapshots?.length))
        throw new RuleError(
          "Cannot re-read the text. Check channel and content access or paste text in the sandbox.",
        )
      const member = await remote.member(msg.author.id).catch(() => null)
      const author = member && member.user.id === msg.author.id ? identify(c, member) : null
      const src = asSource(c, msg, author, state)
      return {
        ...render(state, src, action),
        components: [
          row(
            ...sections.map((s) =>
              button("Section " + s, ["see", s, id, "0", uid].join(":"), s === action ? 1 : 2),
            ),
          ),
        ],
      }
    }
    if (!c.writes || who.role === "Student") throw new RuleError("You cannot publish in this course.")
    if (i.type === 5 && step === "edit" && ["publish", "flag", "resolve"].includes(action)) {
      const [m, state] = await Promise.all([remote.message(id), store.get()])
      const source = asSource(c, m, who, state)
      if (
        m.id !== id ||
        !m.content ||
        m.author.id !== uid ||
        source.kind !== "official" ||
        Date.parse(source.version) !== Number(stamp)
      )
        throw new RuleError("Source changed or unavailable. Preview your original post again.")
      const input = Object.fromEntries(
        (data?.components ?? [])
          .flatMap((r) => (r.component ? [r.component] : (r.components ?? [])))
          .map((x) => [x.custom_id, x.value.trim()]),
      )
      const code = input.section?.toUpperCase()
      if (!["A", "B", "AB"].includes(code))
        throw new RuleError("Choose A, B or AB. No section is assumed.")
      const requested = code.split("") as Section[],
        values: Values = {}
      for (const f of fields) if (input[f]) values[f] = input[f] === "CLEAR" ? "" : input[f]
      const changes = selections(requested, values).filter(
        (x) =>
          action !== "publish" || state.cells[slot(x.section, x.field)].current?.entry.value !== x.value,
      )
      const p = preview(state, {
        actor: who,
        id: i.id,
        intent: action as Intent,
        at: now(),
        source,
        changes,
        reason: input.reason,
      })
      await store.draft(p)
      const lines = p.items.map(
        (x) =>
          x.key +
          " · " +
          (x.old === null ? "Unset" : safe(display(x.old))) +
          " → " +
          safe(display(x.value)) +
          " · v" +
          x.expectedRevision +
          (x.previous ? " · " + x.previous : "") +
          (x.manual ? " · manual" : "") +
          (x.open.length ? " · closes " + x.open.length : ""),
      )
      return {
        content: [
          "**Review " + action + " · CS101 midterm · UTC+8**",
          safe(m.content).slice(0, 220),
          ...lines,
          safe(p.reason),
          "Unlisted fields stay unchanged.",
        ].join("\n"),
        components: [row(button("Confirm " + action, ["save", action, i.id, "0", uid].join(":"), 3))],
      }
    }
    if (i.type === 3 && step === "save") {
      const p = await store.find(id, who)
      if (p.intent !== action) throw new RuleError(stale)
      const m = await remote.message(p.source.id)
      if (
        m.author.id !== uid ||
        m.id !== p.source.id ||
        m.channel_id !== c.course.channel ||
        m.content !== p.source.text ||
        (m.edited_timestamp || m.timestamp) !== p.source.version
      )
        throw new RuleError("Source changed. Start a new preview.")
      const result = await store.save(p, who)
      const pin = summary(result.state, now())
      return {
        content:
          (result.retry ? "Already saved. Current snapshot" : "Saved. Review before copying") +
          " · both sections in this channel. Update the pin manually.\n" +
          pin.replace(/[`@]/g, ""),
      }
    }
    throw new RuleError("Start a new message command.")
  }
  return {
    modal: (i) => editModal(i, c),
    async handle(i) {
      try {
        return await work(i)
      } catch (e) {
        if (e instanceof RuleError) return { content: e.message }
        throw e
      }
    },
  }
}
