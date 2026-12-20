import { noticeConcern } from "../extract/context"
import { clockPattern, extract, otherExam, same } from "../extract"
import {
  courseId,
  keys,
  slot,
  sourceId,
  permitted,
  type Actor,
  type Source,
  type State,
  type Proposal,
  type Selection,
  type Intent,
  type Item,
  type RecordEvent,
  type Field,
} from "./model"
import { replay } from "./replay"
import { resemblesPin, nonOriginal } from "./pin"

export class RuleError extends Error {}
function requireRule(ok: unknown, message: string): asserts ok {
  if (!ok) throw new RuleError(message)
}
export const stale = "This preview is out of date. Review the latest differences."
export type Draft = {
  id: string
  actor: Actor
  intent: Intent
  source: Source
  changes: Selection[]
  reason?: string
  manualTime?: boolean
  at: string
}
export function preview(state: State, d: Draft): Proposal {
  const { id, actor, intent, source, changes, at } = d
  const reason = (d.reason ?? "").trim(),
    event = courseId(state.course)
  requireRule(
    actor.courseId === event && source.courseId === event && source.channel === state.course.channel,
    "Wrong course or channel.",
  )
  requireRule(
    id && Number.isFinite(Date.parse(at)) && source.id && source.version && source.text.length <= 4000,
    "Invalid version.",
  )
  requireRule(
    ["publish", "resolve", "flag"].includes(intent) && changes.length && changes.length <= keys.length,
    "Select a section and at least one field.",
  )
  requireRule(
    intent === "publish" || (reason.length > 0 && reason.length <= 300),
    "Explain the decision.",
  )
  requireRule(
    source.author?.id === actor.id &&
      source.author.courseId === event &&
      ["official", "manual"].includes(source.kind),
    "Use your own source or a manual confirmation.",
  )
  requireRule(
    intent !== "flag" || (source.kind === "official" && changes.length === 1 && !source.reference),
    "Choose one field from your own official post.",
  )
  requireRule(!resemblesPin(source.text), nonOriginal)
  const concern = noticeConcern(source.text, state.course.date)
  if (concern) throw new RuleError(concern.message)
  requireRule(
    state.course.course !== "CS101" || !otherExam(source.text),
    "Use a notice for this course and exam.",
  )
  const parsed = extract(source.text)
  const manualTime =
    d.manualTime === true && intent === "publish" && changes.some((c) => c.field === "time")
  requireRule(!d.manualTime || manualTime, "Only a published exam start can be verified manually.")
  const items: Item[] = changes
    .map(({ section, field, value }): Item | null => {
      const key = slot(section, field)
      requireRule(
        permitted(actor, state.course, key, intent),
        "No permission for " + key + ". Uncheck it to continue.",
      )
      requireRule(
        !parsed.scope.length || parsed.scope.includes(section),
        "The original addresses a different section. Correct the text or selected section.",
      )
      const cell = state.cells[key],
        head = cell.current
      requireRule(cell.status !== "pending", "Missing evidence. Complete the history first.")
      requireRule(
        typeof value === "string" &&
          value === value.trim() &&
          !/[\n\r\u0000-\u001F]/.test(value) &&
          value.length <= 80,
        "Use one short, trimmed value.",
      )
      requireRule(
        field !== "time" ||
          intent === "resolve" ||
          !parsed.timeReview ||
          parsed.values.time === value ||
          manualTime,
        "Verify the exam start separately before using a manual time.",
      )
      requireRule(field !== "time" || clockPattern.test(value), "Enter time in 24-hour HH:mm format.")
      requireRule(value || head?.entry.value, "Nothing to clear.")
      const manual =
        (manualTime && field === "time") ||
        source.kind === "manual" ||
        parsed.values[field] === undefined ||
        !same(field, parsed.values[field]!, value) ||
        intent === "resolve"
      if (intent === "flag") {
        requireRule(
          head &&
            source.sent &&
            Date.parse(source.sent) > Date.parse(head.record.confirmed) &&
            !manual &&
            parsed.scope.includes(section),
          "Use a newer, verifiable notice with an explicit section and value.",
        )
        requireRule(!same(field, head.entry.value, value), "The notice already matches.")
        requireRule(
          !state.log.some(
            (r) => sourceId(r.source) === sourceId(source) && r.entries.some((e) => e.key === key),
          ),
          "This notice has already been recorded.",
        )
      } else if (intent === "resolve") {
        requireRule(
          cell.status === "hold" && [head, ...cell.disputes].some((p) => p?.entry.value === value),
          "Choose a listed value to resolve.",
        )
      } else {
        requireRule(cell.status !== "hold", "The course lead must resolve this field first.")
        // An unchanged sentence must not reassign its existing proof. Check scope,
        // access and holds before skipping it, even for a mixed update.
        if (head && same(field, head.entry.value, value)) return null
        requireRule(
          !state.log.some(
            (r) => sourceId(r.source) === sourceId(source) && r.entries.some((e) => e.key === key),
          ),
          "Already confirmed. Use a new post or manual decision.",
        )
      }
      return {
        key,
        value,
        manual,
        old: head?.entry.value ?? null,
        previous: head?.record.id ?? null,
        expectedRevision: cell.revision,
        open: cell.disputes.map((p) => p.record.id),
      }
    })
    .filter((i): i is Item => i !== null)
  requireRule(items.length, "No change. The selected fields already match their confirmations.")
  requireRule(new Set(items.map((i) => i.key)).size === items.length, "Duplicate field.")
  return {
    id,
    courseId: event,
    actorId: actor.id,
    intent,
    source: structuredClone(source),
    items,
    reason,
    created: at,
    ...(manualTime && items.some((i) => i.key.endsWith(".time")) ? { manualTime: true } : {}),
  }
}
export function commit(state: State, p: Proposal, actor: Actor, now: string): State {
  requireRule(
    p.actorId === actor.id && p.courseId === courseId(state.course) && actor.courseId === p.courseId,
    "Wrong actor or event.",
  )
  const existing = state.log.find((r) => r.id === p.id)
  if (existing) {
    requireRule(
      existing.actor.id === p.actorId &&
        existing.intent === p.intent &&
        existing.reason === p.reason &&
        existing.source.text === p.source.text &&
        sourceId(existing.source) === sourceId(p.source) &&
        existing.entries.length === p.items.length &&
        p.items.every(
          (i, n) => existing.entries[n].key === i.key && existing.entries[n].value === i.value,
        ),
      "Operation ID reused.",
    )
    return state
  }
  const age = Date.parse(now) - Date.parse(p.created)
  requireRule(age >= 0 && age <= 10 * 60 * 1000, stale)
  for (const i of p.items) {
    const c = state.cells[i.key]
    requireRule(
      c &&
        c.revision === i.expectedRevision &&
        (c.current?.record.id ?? null) === i.previous &&
        c.disputes.length === i.open.length &&
        c.disputes.every((d) => i.open.includes(d.record.id)),
      stale,
    )
  }
  const fresh = preview(state, {
    ...p,
    actor,
    at: now,
    changes: p.items.map((i) => ({
      section: i.key[0] as "A" | "B",
      field: i.key.slice(2) as Field,
      value: i.value,
    })),
  })
  requireRule(fresh.items.length === p.items.length, stale)
  const record: RecordEvent = {
    id: p.id,
    courseId: p.courseId,
    actor: structuredClone(actor),
    intent: p.intent,
    source: structuredClone(p.source),
    reason: p.reason,
    confirmed: now,
    entries: fresh.items.map((i) => ({
      key: i.key,
      value: i.value,
      revision: i.expectedRevision + 1,
      supersedes: p.intent === "flag" ? null : i.previous,
      against: p.intent === "flag" ? i.previous : null,
      resolves: p.intent === "resolve" ? i.open : [],
      manual: i.manual,
    })),
  }
  return replay(state.course, [...state.log, record])
}
