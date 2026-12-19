import { noticeConcern } from "../extract/context"
import { extract, same } from "../extract"
import {
  courseId,
  sourceId,
  permitted,
  slot,
  timeLabel,
  display,
  sections,
  fields,
  label,
  type Field,
  type Proof,
  type Section,
  type Source,
  type State,
  type Values,
  type Span,
} from "./model"
export type Status =
  | "pending"
  | "hold"
  | "unconfirmed"
  | "changed"
  | "reconfirmed"
  | "matches"
  | "unverified"
  | "missing"
  | "other"
export type Result = {
  field: Field
  status: Status
  claim?: string
  span?: Span
  current: Proof | null
  options: Proof[]
}
export const statusText: Record<Status, string> = {
  pending: "Evidence incomplete",
  hold: "On hold",
  unconfirmed: "Unconfirmed update",
  changed: "Changed",
  reconfirmed: "Reconfirmed later",
  matches: "Matches",
  unverified: "Unverified source",
  missing: "Not mentioned",
  other: "Different section",
}
export const scopeNote =
  "Only the selected message and confirmed records are checked. Canon does not scan the chat."
export function visible(p: Proof, targets: readonly Section[]) {
  return p.record.source.kind !== "removed" && targets.every((s) => p.record.source.audience.includes(s))
}
// A comparison can expose the confirmed field and staff role. Never hand the reader
// an internal actor ID, a second field's values, or an inaccessible source body.
export function readerProof(proof: Proof, audience: readonly Section[]): Proof {
  const allowed = visible(proof, audience)
  const { record, entry } = structuredClone(proof)
  record.actor.id = ""
  record.source.author = null
  record.entries = [entry]
  if (!allowed) {
    record.source.id = ""
    record.source.version = ""
    record.source.text = ""
    record.source.channel = ""
    record.source.sent = null
    record.source.received = ""
    record.source.audience = []
    delete record.source.url
    delete record.source.reference
    record.reason = ""
  }
  return { record, entry }
}
export function check(state: State, source: Source, section: Section, override?: Values): Result[] {
  const parsed = extract(source.text)
  const concern = noticeConcern(source.text, state.course.date)
  const inCourse = source.courseId === courseId(state.course) && source.channel === state.course.channel
  if (!inCourse || !sections.includes(section) || !source.audience.includes(section))
    throw new Error("Select the correct event and section.")
  const values = override ?? parsed.values
  return fields.map((field) => {
    const key = slot(section, field),
      cell = state.cells[key],
      head = cell.current,
      claim = values[field]
    const span = claim === parsed.values[field] ? parsed.spans[field] : undefined
    const result = (status: Status): Result => ({
      field,
      status,
      claim,
      span,
      current: cell.status === "pending" || !head ? null : readerProof(head, [section]),
      options: cell.status === "pending" ? [] : cell.disputes.map((p) => readerProof(p, [section])),
    })
    if (cell.status === "hold") return result("hold")
    if (cell.status === "pending" || !head) return result("pending")
    if (claim === undefined) return result("missing")
    if (parsed.scope.length && !parsed.scope.includes(section)) return result("other")
    const postKey = source.kind === "forward" ? source.reference : sourceId(source)
    const verified = state.log.find(
      (r) =>
        r.intent !== "flag" &&
        sourceId(r.source) === postKey &&
        r.source.kind !== "removed" &&
        r.source.audience.includes(section) &&
        r.source.text === source.text &&
        r.entries.some((e) => e.key === key && !e.manual && same(field, e.value, claim)),
    )
    const matches = same(field, head.entry.value, claim)
    if (verified && span) {
      if (!matches) return result("changed")
      return result(head.record.id === verified.id ? "matches" : "reconfirmed")
    }
    if (
      !matches &&
      !concern &&
      source.kind === "official" &&
      source.author &&
      permitted(source.author, state.course, key, "publish") &&
      source.sent &&
      source.version &&
      span &&
      parsed.scope.includes(section) &&
      Date.parse(source.sent) > Date.parse(head.record.confirmed)
    )
      return result("unconfirmed")
    return result("unverified")
  })
}
export function summary(state: State, at: string, targets: readonly Section[] = sections) {
  const { course } = state
  const lines = [course.label + " · " + course.date + " · UTC+8"]
  for (const s of targets) {
    lines.push(
      "Section " +
        s +
        " · " +
        fields
          .map((f) => {
            const c = state.cells[slot(s, f)]
            const p = c.current
            if (c.status === "hold") return label[f] + " on hold — contact the course lead"
            if (!p || c.status !== "confirmed") return label[f] + " awaiting evidence"
            const r = p.record
            const ref =
              visible(p, targets) && r.source.url
                ? r.source.url
                : r.actor.role + " " + timeLabel(r.confirmed) + " · " + r.id.slice(0, 8)
            return label[f] + " " + display(p.entry.value) + " (" + ref + ")"
          })
          .join(" · "),
    )
  }
  return [
    ...lines,
    "Snapshot generated " + timeLabel(at) + " UTC+8. Review and update the pin manually.",
  ].join("\n")
}
