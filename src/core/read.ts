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
  type Item,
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
// Labels are stable within a snapshot. Do not expose Discord interaction IDs or
// collapse distinct decisions with the same prefix.
export function decisionLabel(state: State, recordId: string) {
  return /^[DURC]\d+$/.test(recordId)
    ? recordId
    : "Ref " + (state.log.findIndex((r) => r.id === recordId) + 1)
}

// Use the references captured by this preview. A later challenge must not
// silently change the scope of a ruling which is already on screen.
export function disputeReview(state: State, item: Item, action: "flag" | "resolve") {
  if (item.old === null || !item.previous) throw Error("Missing the prior decision.")
  const rows = [
    { kind: "Published", value: display(item.old), ref: decisionLabel(state, item.previous) },
    ...item.open.map((id) => {
      const entry = state.log.find((r) => r.id === id)?.entries.find((e) => e.key === item.key)
      if (!entry) throw Error("Missing a disputed value.")
      return { kind: "Candidate", value: display(entry.value), ref: decisionLabel(state, id) }
    }),
  ]
  if (action === "flag") rows.push({ kind: "Candidate", value: display(item.value), ref: "This notice" })
  const outcome =
    action === "flag"
      ? "Put this field on hold"
      : (item.value === item.old ? "Keep " : "Adopt ") + display(item.value)
  return { rows, outcome }
}

export function summary(state: State, at: string, targets: readonly Section[] = sections) {
  const { course } = state
  const lines = [course.label + " · " + course.date + " · UTC+8"]
  const sources = new Map<string, string>()
  for (const s of targets) {
    const values = fields.map((f) => {
      const cell = state.cells[slot(s, f)],
        proof = cell.current
      if (cell.status === "hold") return label[f] + " on hold — contact the course lead"
      if (cell.status !== "confirmed" || !proof) return label[f] + " awaiting evidence"
      const r = proof.record,
        name = decisionLabel(state, r.id)
      const link = visible(proof, targets) && r.source.url ? " · " + r.source.url : ""
      sources.set(name, name + " · " + r.actor.role + " · " + timeLabel(r.confirmed) + link)
      return (
        label[f] +
        " " +
        display(proof.entry.value) +
        " (" +
        name +
        (proof.entry.manual ? " · manual" : "") +
        ")"
      )
    })
    lines.push("Section " + s + " · " + values.join(" · "))
  }
  const checkpoint =
    targets.length === 2 && targets[0] === "A" && targets[1] === "B" ? " #" + state.log.length : ""
  return [
    ...lines,
    ...sources.values(),
    "Canon snapshot" + checkpoint + " · " + timeLabel(at) + " UTC+8. Review before pinning.",
  ].join("\n")
}
