import {
  courseId,
  sections,
  type Section,
  selections,
  sourceId,
  type Actor,
  type Course,
  type Role,
  type Source,
  type State,
  type Intent,
} from "../core/model"
import { extract } from "../extract"
import { preview, commit } from "../core/write"
import { replay } from "../core/replay"
export const exam: Course = {
  space: "sandbox",
  course: "CS101",
  term: "2026-27",
  event: "midterm",
  channel: "course",
  label: "CS101 midterm",
  date: "2027-01-15",
  zone: "Asia/Hong_Kong",
}
export function actor(role: Role, id: string = role, c: Course = exam): Actor {
  return { id, role, courseId: courseId(c), sections }
}
export const teacher = actor("Teacher", "instructor"),
  ta = actor("TA"),
  lead = actor("Course lead"),
  student = actor("Student"),
  second = actor("Teacher", "other")
export function makeSource(
  id: string,
  text: string,
  author: Actor | null,
  at: string,
  kind: Source["kind"] = "official",
  c: Course = exam,
): Source {
  return {
    id,
    version: "1",
    channel: c.channel,
    courseId: courseId(c),
    text,
    author,
    sent: at,
    received: at,
    kind,
    audience: sections,
  }
}
export const M1 = makeSource(
  "M1",
  "CS101 midterm, Friday Jan 15 at 14:00 in Hall A. You may bring one A4 sheet.",
  teacher,
  "2026-12-15T01:00:00Z",
)
export const M2 = makeSource(
  "M2",
  "Room change for both sections. Please go to B204.",
  ta,
  "2026-12-16T03:20:00Z",
)
export const M3 = makeSource(
  "M3",
  "Section B only, the exam now starts at 16:00.",
  teacher,
  "2026-12-17T06:05:00Z",
)
export const M4 = {
  ...makeSource("M4", M1.text, student, "2026-12-18T02:00:00Z", "forward"),
  reference: sourceId(M1),
}
export const M5 = makeSource(
  "M5",
  "I heard Section B starts at 17:00?",
  student,
  "2026-12-18T02:01:00Z",
  "paste",
)
export const M6 = makeSource(
  "M6",
  "Section B returns to 14:00. This replaces my 16:00 update. The room stays the same.",
  teacher,
  "2026-12-18T05:10:00Z",
)
export const N1 = makeSource("N1", "Section B starts at 15:30.", teacher, "2026-12-18T07:10:00Z")
export const S1 = makeSource(
  "S1",
  "Section B starts at 15:00 according to the exam office schedule.",
  second,
  "2026-12-18T07:10:00Z",
)
export function fromPost(
  state: State,
  source: Source,
  id: string,
  intent: Intent = "publish",
  reason = "",
  selected?: readonly Section[],
) {
  const { values, scope } = extract(source.text)
  return preview(state, {
    source,
    id,
    actor: source.author!,
    intent,
    reason,
    at: source.sent!,
    changes: selections(selected ?? scope, values),
  })
}
export function recordPost(
  state: State,
  source: Source,
  id: string,
  intent: Intent = "publish",
  reason = "",
  selected?: readonly Section[],
) {
  return commit(
    state,
    fromPost(state, source, id, intent, reason, selected),
    source.author!,
    new Date(Date.parse(source.sent!) + 60000).toISOString(),
  )
}
export function initial() {
  return [M1, M2, M3].reduce(
    (state, s, i) => recordPost(state, s, "D" + (i + 1), "publish", "", i === 0 ? sections : undefined),
    replay(exam, []),
  )
}
