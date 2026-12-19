import { expect, it } from "vitest"
import { initial, makeSource, teacher } from "../src/demo/scenario"
import { check } from "../src/core/read"
import { preview } from "../src/core/write"
import { extract } from "../src/extract"
import { noticeConcern } from "../src/extract/context"
const course = initial(),
  at = "2026-12-18T07:10:00Z"
const notice = (text: string) => makeSource("logistics", text, teacher, at)
function alerts(text: string) {
  return check(course, notice(text), "B")
    .filter((r) => r.status === "unconfirmed")
    .map((r) => r.field)
}
function draft(text: string) {
  return preview(course, {
    id: "proposal",
    intent: "publish",
    actor: teacher,
    source: notice(text),
    at,
    changes: [{ section: "B", field: "time", value: "15:30" }],
  })
}
it("accepts unambiguous, matching short dates in either order and in full-width characters", () => {
  for (const d of ["1/15", "15/1", "01/15/2027", "15-01-2027", "2027/1/15", "１／１５", "01/15/27"]) {
    const n = "Section B on " + d + " at 15:30."
    expect(alerts(n), n).toEqual(["time"])
  }
})
it("rejects incompatible numeric dates and unresolved relative dates on both the read and write paths", () => {
  const bad = [
    "B 班 1/16 15:30 考试。",
    "Section B at 15:30 on 16/01/2027.",
    "Section B at 15:30 on 01/15/2028.",
    "Section B on 1/15/26 at 15:30.",
    "Section B at 15:30 today.",
    "B 班昨天是 15:30 开考。",
    "B 班下周五 15:30 考。",
    "Section B at 15:30 next Friday.",
  ]
  for (const text of bad) {
    expect.soft(alerts(text), text).toEqual([])
    expect.soft(noticeConcern(text, course.course.date)?.kind, text).toBe("date")
    expect.soft(() => draft(text), text).toThrow(/date/i)
  }
})
it("does not promote door, arrival, registration, closing or office-hour clocks to exam start times", () => {
  for (const text of [
    "Section B, doors open at 15:30.",
    "Section B check-in at 15:30.",
    "Section B registration closes at 15:30.",
    "Section B office hours at 15:30.",
    "Section B, arrive by 15:30.",
    "Section B, the exam ends at 15:30.",
    "B 班请于 15:30 前到场，考试时间不变。",
    "B 班 15:30 开始签到。",
    "B 班 15:30 交卷。",
    "B 班 15:30 开门。",
  ]) {
    expect.soft(alerts(text), text).toEqual([])
    expect.soft(extract(text).values.time, text).toBeUndefined()
    expect.soft(() => draft(text), text).toThrow()
  }
})
it("does not reinterpret an ambiguous afternoon or PM time as an early morning start", () => {
  for (const n of [
    "Section B at ３：００ PM.",
    "Section B at ３：００ ｐ．ｍ．",
    "B 班下午 ３：００ 开考。",
    "B 班晚上 7:15 考试。",
    "Section B at 3:00 pm.",
  ]) {
    expect.soft(alerts(n), n).toEqual([])
    expect.soft(extract(n).values.time, n).toBeUndefined()
  }
})
it("withholds a logistics clock without suppressing an independent room change", () => {
  const text = "Section B now meets in C309. Doors open at 15:30."
  expect(alerts(text)).toEqual(["room"])
  const p = preview(course, {
    id: "room",
    intent: "publish",
    actor: teacher,
    source: notice(text),
    at,
    changes: [{ section: "B", field: "room", value: "C309" }],
  })
  expect(p.items).toMatchObject([{ key: "B.room", value: "C309", manual: false }])
})
it("explicit exam times survive logistics in an adjacent sentence and preserve the original character span", () => {
  for (const [text, raw] of [
    ["Section B: doors open at 14:30. The exam starts at 15:30.", "15:30"],
    ["B 班 14:30 开始签到，考试于 15：30 开始。", "15：30"],
    ["B 班 15:30 开考，17:30 交卷。", "15:30"],
    ["🎓 B 班 １４：３０ 进场，１５：３０ 开考。", "１５：３０"],
    ["Section B starts at 15:30. Please arrive early.", "15:30"],
  ]) {
    const parsed = extract(text)
    expect.soft(parsed.values.time, text).toBe("15:30")
    expect.soft(alerts(text), text).toEqual(["time"])
    const span = parsed.spans.time
    expect(span?.raw).toEqual(raw)
    if (span) expect(text.slice(span.start, span.end)).toEqual(raw)
  }
})
