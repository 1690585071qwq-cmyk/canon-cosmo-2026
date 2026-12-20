import { resemblesPin, inspectPin, unmatchedPin, auditNote, nonOriginal } from "../core/pin"
import { noticeConcern } from "../extract/context"
import { extract, otherExam } from "../extract"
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
} from "../core/model"
import {
  summary,
  check,
  visible,
  statusText,
  scopeNote,
  decisionLabel,
  disputeReview,
} from "../core/read"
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
const wrongEvent = "This channel is for the CS101 midterm only. Check the course and exam with staff."
const restricted =
  "Use a short, text-only announcement for this exam (up to 500 characters). No attachments or forwarded material."
function noticeError(m: Message, c: Settings) {
  if (resemblesPin(m.content)) return nonOriginal
  const concern = noticeConcern(m.content, c.course.date)
  if (concern) return concern.message
  if (otherExam(m.content)) return wrongEvent
  if (
    !m.content.trim() ||
    m.content.length > 500 ||
    m.attachments?.length ||
    m.author.bot ||
    m.message_reference?.type === 1 ||
    m.message_snapshots?.length
  )
    return restricted
}
const now = () => new Date().toISOString()
const safe = (s: string) => s.replace(/[\x00-\x1f`\\*_{}\[\]()<>~|@#]/g, " ")
function previewText(text: string) {
  return safe(
    text
      .replace(/<@!?\d+>/g, "")
      .replace(/<@&\d+>/g, "")
      .replace(/<#\d+>/g, ""),
  ).trim()
}
function pinButton(s: State, who: Actor) {
  return who.role !== "Student" && s.log.length && !s.issues.length
    ? [button("Get pin text", ["pin", "current", String(s.log.length), "0", who.id].join(":"))]
    : []
}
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
    i.type !== 2 ||
    i.data?.type !== 3 ||
    !m ||
    noticeError(m, c) ||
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
      item(
        intent === "publish" && parsed.timeReview && !parsed.values.time
          ? "Time · START HH:mm if verified separately"
          : "Time · HH:mm (blank skips)",
        "time",
        parsed.values.time,
      ),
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
        const link = ref.url && visible(p, [section]) ? ref.url : undefined
        const manual = p.entry.manual && p.record.intent === "publish"
        const shown = link && !manual ? "[" + text + "](" + link + ")" : text
        return (
          shown +
          " · " +
          p.record.actor.role +
          " · " +
          timeLabel(p.record.confirmed) +
          (p.entry.manual ? " · manual" : "") +
          (manual && link ? " · [context](" + link + ")" : "")
        )
      })
      .filter(Boolean)
      .join(" vs ")
    const field = "**" + label[r.field] + "** · " + statusText[r.status]
    const prior =
      r.claim && !["matches", "reconfirmed", "other", "hold"].includes(r.status) ? safe(r.claim) : ""
    const detail =
      prior && r.status === "changed"
        ? prior + " → " + evidence
        : [prior ? "Post: " + prior : "", evidence ? (prior ? "Record: " : "") + evidence : ""]
            .filter(Boolean)
            .join(" · ")
    lines.push(field + (detail ? "\n" + detail : ""))
    if (r.status === "hold") lines.push("Ask the course lead. This field is unresolved.")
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
    async function readSelected(msg: Message) {
      const text = msg.message_snapshots?.[0]?.message.content ?? msg.content
      if (!text?.trim())
        throw new RuleError(
          "The selected text is unavailable. Invoke Check with Canon directly on a text notice.",
        )
      if (otherExam(text)) throw new RuleError(wrongEvent)
      const concern = noticeConcern(text, c.course.date)
      if (concern && concern.kind !== "wording") throw new RuleError(concern.message)
      const [state, member] = await Promise.all([
        store.get(),
        msg.author.bot || msg.message_snapshots?.length
          ? null
          : remote.member(msg.author.id).catch(() => null),
      ])
      const author = member && member.user.id === msg.author.id ? identify(c, member) : null
      const src = asSource(c, msg, author, state)
      return { state, src }
    }
    if (i.type === 2) {
      const m = target(i)
      if (!m) throw new RuleError("Select an accessible original message.")
      if (data?.name === commands[0]) {
        const copy = m.message_snapshots?.[0]?.message.content ?? m.content
        if (resemblesPin(copy ?? "")) {
          const state = await store.get()
          const report = inspectPin(state, copy)
          if (!report) return { content: unmatchedPin }
          const format = (links: boolean) => {
            const changes = report.differences.map((r) => {
              const reason =
                r.status === "newSource"
                  ? "New source"
                  : r.status === "changed"
                    ? "Value changed"
                    : r.status === "settled"
                      ? "Now confirmed"
                      : "Ask the lead"
              const head = state.cells[r.key].current
              const url =
                links && r.status !== "unresolved" && head && visible(head, sections)
                  ? head.record.source.url
                  : null
              const brief = (s: string) => safe(s).trim().replace(/ +/g, " ")
              const latest =
                head?.entry.manual && head.record.intent === "publish" && r.status !== "unresolved"
                  ? brief(r.now) + " · manual" + (url ? " · [context](" + url + ")" : "")
                  : url
                    ? "[" + brief(r.now) + "](" + url + ")"
                    : brief(r.now)
              return (
                "Section " +
                r.name +
                " · " +
                reason +
                " · " +
                (r.was === r.now ? latest : brief(r.was) + " → " + latest)
              )
            })
            return [
              "**Saved pin · " + report.matches + " / " + report.rows.length + " answers still match**",
              ...changes,
              changes.length
                ? "Review the current summary with staff."
                : "All six references match too.",
              auditNote,
            ].join("\n")
          }
          const content = format(true)
          // Long author-supplied room names can use up the message budget.
          // Keep the differences if all links would push this over the limit.
          return { content: content.length > 1950 ? format(false) : content }
        }
        // Only the context-menu target is guaranteed by the message-content exception.
        // Supply both sections now, without relying on a second REST fetch.
        const { state, src } = await readSelected(m)
        const combined = sections
          .map((s) => render(state, src, s).content.replace(scopeNote, "").trim())
          .join("\n\n")
        const note = "Private · check only. " + scopeNote
        const content =
          combined.length + note.length < 1990
            ? combined + "\n" + note
            : "Choose a section for a detailed check. " + note
        return {
          content,
          components: [
            row(
              ...sections.map((s) => button("Section " + s, ["see", s, m.id, "0", uid].join(":"), 1)),
              ...pinButton(state, who),
            ),
          ],
        }
      }
      if (c.writes && who.role === "Student")
        throw new RuleError(
          "You cannot publish in this course. Use Check with Canon to review this message.",
        )
      if (c.writes && noticeError(m, c)) throw new RuleError(noticeError(m, c))
      throw new RuleError(
        c.writes
          ? "Select your own authorized original notice."
          : "Publishing is disabled. Check with Canon is read-only.",
      )
    }
    if (owner !== uid || !id) throw new RuleError("Use your own current interaction.")
    if (i.type === 3 && step === "pin" && action === "current") {
      if (who.role === "Student") throw new RuleError("Only course staff can prepare a pin.")
      const state = await store.get()
      if (!state.log.length || state.issues.length)
        throw new RuleError("Pin unavailable. Review the course history with the lead.")
      const pin = summary(state, now())
      if (pin.includes("\x60\x60\x60") || pin.length > 1780)
        throw new RuleError("The summary requires staff review. No pin was changed.")
      const intro =
        String(state.log.length) === id
          ? "Current pin text"
          : "Decisions changed. This is the latest pin text"
      return {
        content:
          intro +
          " · Review both sections. Copy the block into this channel and pin it manually.\n\x60\x60\x60\n" +
          pin +
          "\n\x60\x60\x60",
      }
    }
    if (i.type === 3 && step === "see" && (action === "A" || action === "B")) {
      const msg = await remote.message(id)
      if (msg.id !== id) throw new RuleError("Select the original message again.")
      const { state, src } = await readSelected(msg)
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
      if (!m.content)
        throw new RuleError(
          "Cannot verify the post again. Use a fresh original text notice that mentions the app.",
        )
      const issue = noticeError(m, c)
      if (issue) throw new RuleError(issue)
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
      if (Object.values(values).some((v) => /[\x60@<>\[\]_*|~\\]|https?:\/\//i.test(v)))
        throw new RuleError("Use plain values without mentions, links or formatting.")
      // In a modal an empty clock can mean that the notice only mentions
      // a different activity. Require an explicit teacher decision for it.
      const explicit = action === "publish" && values.time?.match(/^START\s+(\d{2}:\d{2})$/i)
      if (explicit) values.time = explicit[1]
      const changes = selections(requested, values)
      if (who.role === "TA" && (action !== "publish" || changes.some((x) => x.field !== "room")))
        throw new RuleError(
          "No permission for this change. A TA may publish room changes only. Reopen Preview update and leave Time and Materials blank.",
        )
      if (action === "publish" && values.time && !explicit) {
        const parsed = extract(m.content)
        if (parsed.timeReview && parsed.values.time !== values.time)
          throw new RuleError(
            parsed.timeReview +
              " Verify the exam start separately. Reopen Preview update and enter START HH:mm for a manual decision, or leave Time blank.",
          )
      }
      const p = preview(state, {
        actor: who,
        id: i.id,
        intent: action as Intent,
        at: now(),
        source,
        changes,
        reason: input.reason,
        manualTime: !!explicit,
      })
      const lines = p.items.map((x) => {
        if (p.intent !== "publish") {
          const { rows, outcome } = disputeReview(state, x, p.intent)
          return [
            "**Section " +
              x.key[0] +
              " · " +
              label[x.key.slice(2) as keyof Values] +
              "** · v" +
              x.expectedRevision,
            ...rows.map((r) => r.kind + " · " + safe(r.value) + " (" + r.ref + ")"),
            "**" + safe(outcome) + "**",
          ].join("\n")
        }
        return (
          x.key +
          " · " +
          (x.old === null ? "Unset" : safe(display(x.old))) +
          " → " +
          safe(display(x.value)) +
          " · v" +
          x.expectedRevision +
          (x.previous ? " · " + decisionLabel(state, x.previous) : "") +
          (x.manual ? " · manual" : "")
        )
      })
      const review = { publish: "publish", flag: "discrepancy", resolve: "ruling" }[p.intent]
      const effect = {
        publish: "",
        flag: "Students will see all options and a prompt to ask the course lead.",
        resolve: "This ruling becomes the new source and closes every dispute shown.",
      }[p.intent]
      const content = [
        "**Review " + review + " · CS101 midterm · UTC+8**",
        previewText(m.content),
        p.manualTime
          ? "Manual exam start · You verified this time separately. Confirming will replace the start."
          : "",
        ...lines,
        p.reason ? "Reason · " + previewText(p.reason) : "",
        effect,
        "Unlisted fields stay unchanged.",
      ]
        .filter(Boolean)
        .join("\n")
      if (content.length > 1950)
        throw new RuleError("This preview is too long to verify. Start again with fewer fields.")
      await store.draft(p)
      return {
        content,
        components: [
          row(
            button(
              "Confirm " + (p.intent === "flag" ? "hold" : review),
              ["save", action, i.id, "0", uid].join(":"),
              3,
            ),
          ),
        ],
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
          pin,
        components: [row(...pinButton(result.state, who))],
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
