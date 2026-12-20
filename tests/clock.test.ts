import { expect, it } from "vitest"
import { clockCases, contextCases } from "./fixtures/clock-cases"
import { assess } from "../src/demo/assess"
import { initial, teacher, ta, student, makeSource } from "../src/demo/scenario"
import { extract } from "../src/extract"
import { preview, commit } from "../src/core/write"
import { check } from "../src/core/read"
import type { Actor } from "../src/core/model"

const at = "2026-12-18T07:10:00Z"
const state = initial()
function draft(text: string, time = "15:45", manualTime = false, actor: Actor = teacher) {
  return {
    id: "extra",
    actor,
    at,
    intent: "publish" as const,
    source: makeSource("notice", text, actor, at),
    changes: [{ section: "B" as const, field: "time" as const, value: time }],
    manualTime,
  }
}
it.each(clockCases.map((row) => ({ id: row[0], row })))("$id · field alerts after D3", ({ row }) => {
  const { actual, expected } = assess(row)
  expect(actual, row[2]).toEqual(expected)
})

it("keeps a room change when the exam start stays the same", () => {
  for (const scope of [
    "Exam time unchanged",
    "The start time is unchanged",
    "Time stays the same",
    "No change to the exam time",
    "开考时间不变",
    "考试时间保持不变",
    "时间不变",
  ]) {
    const text = "Section B now in C408. " + scope + ". 15:30."
    expect(extract(text).values, text).toEqual({ room: "C408" })
    expect(extract(text).spans.time).toBeUndefined()
  }
})
it("never guesses an exam start from logistics or a clock with an unrelated subject", () => {
  for (const text of [
    "B 班 15:15 发卷。",
    "B 班 15:30 停止入座。",
    "B 班 15:05 开始发放试卷。",
    "B 班 15:00 取号。",
    "Section B bus departs at 15:00.",
    "Section B: the shuttle starts at 15:05.",
    "Section B: cafeteria opens at 15:30.",
    "Section B: wristbands available at 15:40.",
    "Section B: 15:45 seating.",
    "Section B: doors open at 15:30 and close at 15:50.",
    "Section B 15:20 security check begins.",
    "B 班开始安检时间 15:30。",
    "B 班 15:20 开始签到，教室 B103。",
  ]) {
    expect.soft(extract(text).values.time, text).toBeUndefined()
    expect.soft(extract(text).spans.time, text).toBeUndefined()
  }
})
it("binds a start to its own clock across order, language, spacing and adjacent activities", () => {
  for (const text of [
    "Section B: doors open at 15:05 and the exam starts at 15:45 and ends at 17:45.",
    "Section B: the exam ends at 17:45 and begins at 15:45.",
    "Section B starts at 15:45; please arrive by 15:05.",
    "B 班 15:10 开始安检，15:45 开考，17:45 结束。",
    "B 班 15:20 入场 15:45 开始考试 17:45 交卷。",
    "🎓 B 班 １５：４５ 开考、１７：４５ 结束。",
    "Section B: exam start 15:45, doors open 15:20.",
    "Section B: 15:45 exam start, 17:45 end.",
  ]) {
    const p = extract(text)
    expect.soft(p.values.time, text).toBe("15:45")
    const s = p.spans.time
    expect.soft(s?.raw.normalize("NFKC"), text).toBe("15:45")
    if (s) expect(text.slice(s.start, s.end)).toBe(s.raw)
  }
})
it("does not silently choose between two starts, a possible alternative or an ambiguous range", () => {
  for (const s of [
    "starts at 15:45 or 16:30",
    "starts at 15:45 and starts at 16:30",
    "15:45–17:45",
    "exam starts at 15:45 or later at 16:10",
  ]) {
    expect(extract("Section B " + s).values.time, s).toBeUndefined()
  }
})
it("a separately verified start can be reviewed as manual, committed and replayed without a false quote", () => {
  const text = "Section B: doors open at 15:20. Exam time unchanged."
  const d = draft(text, "15:45", true)
  expect(() => preview(state, { ...d, manualTime: false })).toThrow(/exam start/i)
  const p = preview(state, d)
  expect(p.items).toMatchObject([{ key: "B.time", manual: true, value: "15:45" }])
  expect(state.cells["B.time"].current?.entry.value).toBe("16:00")
  const next = commit(state, JSON.parse(JSON.stringify(p)), teacher, at)
  expect(next.cells["B.time"].current?.entry).toMatchObject({ manual: true, value: "15:45" })
  expect(next.cells["A.time"]).toEqual(state.cells["A.time"])
  expect(check(next, d.source, "B")[0].span).toBeUndefined()
  expect(check(next, d.source, "B")[0].status).toBe("missing")
})
it("separate verification does not relax authority, source, section, date or time constraints", () => {
  const msg = "Section B: the shuttle leaves at 15:10."
  for (const a of [student, ta])
    expect(() => preview(state, draft(msg, "15:45", true, a))).toThrow(/permission/i)
  for (const t of [
    "Section A: doors at 15:10.",
    msg + " January 16, 2027.",
    msg + " UTC-5.",
    msg + " CS102.",
    msg + " Maybe?",
  ]) {
    expect(() => preview(state, draft(t, "15:45", true)), t).toThrow()
  }
  expect(() => preview(state, draft(msg, "29:45", true))).toThrow()
  expect(() =>
    preview(state, { ...draft(msg, "15:45", true), intent: "flag", reason: "check" }),
  ).toThrow()
  const p = preview(state, draft(msg, "15:45", true))
  expect(() => commit(state, p, ta, at)).toThrow()
  expect(() => commit(state, p, teacher, "2026-12-18T08:10:00Z")).toThrow()
})
it("keeps separately labelled starts and leaves non-exam clocks or conflicting times unselected", () => {
  for (const [text, expected] of contextCases) {
    const parsed = extract(text)
    expect.soft(parsed.values.time ?? null, text).toBe(expected)
    if (expected) expect.soft(parsed.spans.time?.raw.normalize("NFKC"), text).toBe(expected)
    else expect.soft(parsed.spans.time, text).toBeUndefined()
  }
})
it("does not assume two unlabelled times are a new exam start in a range or a list", () => {
  for (const gap of [" and ", " or ", " to ", " / ", "–", " 和 ", " 至 ", "、"]) {
    expect(extract("Section B starts at 15:45" + gap + "17:45.").values.time, gap).toBeUndefined()
  }
})
it("distinguishes a schedule label from an activity with an exam as its object", () => {
  for (const text of [
    "Section B, registration for the exam starts at 15:45.",
    "B 班考试 15:45 发卷。",
  ]) {
    expect(extract(text).values.time, text).toBeUndefined()
  }
  for (const text of [
    "Section B: 15:25 — doors open. 15:45 — exam begins.",
    "Section B: start 15:45 end 16:45.",
    "Section B: 15:45 start, 17:45 finish.",
  ]) {
    expect(extract(text).values.time, text).toBe("15:45")
  }
})
