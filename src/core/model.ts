export const fields = ["time", "room", "bring"] as const
export const sections = ["A", "B"] as const
export type Field = (typeof fields)[number]
export type Section = (typeof sections)[number]
export type Key = `${Section}.${Field}`
export const keys = sections.flatMap((s) => fields.map((f) => slot(s, f)))
export function slot(s: Section, f: Field): Key {
  return `${s}.${f}`
}
export type Role = "Student" | "TA" | "Teacher" | "Course lead" | "Administrator"
export type Course = {
  space: string
  course: string
  term: string
  event: string
  channel: string
  date: string
  zone: "Asia/Hong_Kong"
  label: string
}
export const courseId = (c: Course) => JSON.stringify([c.space, c.term, c.course, c.event])
export type Actor = { id: string; role: Role; courseId: string; sections: readonly Section[] }
export type Values = Partial<Record<Field, string>>
export type Span = { start: number; end: number; raw: string }
export type Parse = {
  values: Values
  spans: Partial<Record<Field, Span>>
  scope: Section[]
  warnings: string[]
  timeReview?: string
}
export type Source = {
  id: string
  version: string
  courseId: string
  channel: string
  author: Actor | null
  text: string
  sent: string | null
  received: string
  kind: "official" | "paste" | "forward" | "manual" | "removed"
  reference?: string
  audience: readonly Section[]
  url?: string
}
export const sourceId = (s: Source) => JSON.stringify([s.courseId, s.channel, s.id, s.version])
export type Intent = "publish" | "flag" | "resolve"
export type Item = {
  key: Key
  value: string
  old: string | null
  expectedRevision: number
  previous: string | null
  open: string[]
  manual: boolean
}
export type Proposal = {
  id: string
  courseId: string
  actorId: string
  intent: Intent
  source: Source
  items: Item[]
  reason: string
  created: string
  manualTime?: boolean
}
export type Entry = {
  key: Key
  value: string
  revision: number
  supersedes: string | null
  against: string | null
  resolves: string[]
  manual: boolean
}
export type RecordEvent = {
  id: string
  courseId: string
  actor: Actor
  intent: Intent
  source: Source
  entries: Entry[]
  reason: string
  confirmed: string
}
export type Proof = { record: RecordEvent; entry: Entry }
export type Cell = {
  revision: number
  current: Proof | null
  disputes: Proof[]
  status: "empty" | "pending" | "confirmed" | "hold"
}
export type State = { course: Course; log: RecordEvent[]; cells: Record<Key, Cell>; issues: string[] }
export type Selection = { section: Section; field: Field; value: string }
export const label: Record<Field, string> = { time: "Time", room: "Room", bring: "Materials" }
export function selections(scope: readonly Section[], values: Values): Selection[] {
  return scope.flatMap((section) =>
    fields.flatMap((field) =>
      values[field] === undefined ? [] : [{ section, field, value: values[field]! }],
    ),
  )
}
export function permitted(actor: Actor, c: Course, k: Key, action: Intent) {
  if (
    !actor.id ||
    actor.courseId !== courseId(c) ||
    !keys.includes(k) ||
    !actor.sections.includes(k[0] as Section)
  )
    return false
  return (
    actor.role === "Course lead" ||
    (actor.role === "Teacher" && action !== "resolve") ||
    (actor.role === "TA" && action === "publish" && k.endsWith(".room"))
  )
}
export function timeLabel(stamp: string) {
  return new Intl.DateTimeFormat("en-GB", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Hong_Kong",
  }).format(new Date(stamp))
}
export function display(value: string) {
  return value === "" ? "Cleared" : value
}
