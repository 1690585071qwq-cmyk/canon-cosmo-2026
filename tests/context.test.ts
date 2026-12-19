import { it, expect } from "vitest"
import { initial, teacher, makeSource, M4, ta, S1, recordPost } from "../src/demo/scenario"
import { check } from "../src/core/read"
import { commit, preview } from "../src/core/write"
import { selections } from "../src/core/model"
import { noticeConcern } from "../src/extract/context"
import { extract } from "../src/extract"
const at = "2026-12-19T08:01:00Z"
const state = initial()

it("evaluates date and weekday against the selected event, independent of the local clock", () => {
  const qualified = "Section B (UTC+08:00) starts at 13:20."
  expect(extract(qualified).values.time).toBe("13:20")
  expect(noticeConcern(qualified, "2027-01-15")).toBeUndefined()
  const dates = [
    "15 January",
    "Friday Jan 15, 2027",
    "2027年1月15日",
    "2027/01/15",
    "1月15日 周五",
    "Jan. 15th",
    "Fri, 15 Jan 2027",
  ]
  for (const day of dates) {
    expect(noticeConcern(day, "2027-01-15"), day).toBeUndefined()
    expect(noticeConcern(day, "2027-01-16")?.kind, day).toBe("date")
  }
  for (const other of ["Jan 15, 2028", "2027年11月15日", "2027-01-14", "星期二", "January 14–15"])
    expect(noticeConcern(other, "2027-01-15")?.kind, other).toBe("date")
})
it("A request, a conflicting zone and a different exam cannot create a dispute or a confirmation", () => {
  for (const text of [
    "Can Section B start at 15:20?",
    "Section B at 15:20 GMT-4",
    "Section B at 15:20 UTC+08:30",
    "B 班周四 15:20",
    "Section B 15:20 on January 16",
    "CS102 midterm, Section B, 15:20",
  ]) {
    const src = makeSource("proposal", text, teacher, at)
    for (const intent of ["publish", "flag"] as const)
      expect(
        () =>
          preview(state, {
            source: src,
            id: "test",
            actor: teacher,
            at,
            intent,
            changes: selections(["B"], { time: "15:20" }),
            reason: "Verify time",
          }),
        text,
      ).toThrow()
  }
})
it("holds a strict boundary across the 24-hour clock in both languages", () => {
  let i = 0
  for (let hour = 0; hour < 24; hour++)
    for (const minute of [0, 17, 59]) {
      const time = [hour, minute].map((n) => String(n).padStart(2, "0")).join(":")
      for (const [text, valid] of [
        ["Section B on Fri 15 Jan 2027 starts at " + time + " UTC+8.", true],
        ["B 班 1 月 15 日周五 " + time + " 开始。", true],
        ["Section B on 16 Jan 2027 starts at " + time + ".", false],
        ["B 班 1 月 14 日 " + time + " 开始。", false],
        ["Section B starts at " + time + " GMT-4.", false],
        ["B 班 " + time + " 开始吗？", false],
      ] as const) {
        const input = makeSource("probe-" + i, text, teacher, at)
        expect(check(state, input, "B")[0].status === "unconfirmed", text).toBe(
          valid && time !== "16:00",
        )
        i++
      }
    }
  expect(i).toBe(432)
})
it("an unchanged value keeps its old decision across sections, without weakening permissions or holds", () => {
  const src = makeSource("notice", "Both sections start at 16:00 in B204.", teacher, at)
  const d = {
    source: src,
    actor: teacher,
    id: "new",
    at,
    intent: "publish" as const,
    changes: selections(["A", "B"], { time: "16:00", room: "B204" }),
  }
  const p = preview(state, d)
  expect(p.items.map((i) => i.key)).toEqual(["A.time"])
  const done = commit(state, p, teacher, at)
  expect(check(done, M4, "B").map((r) => r.current?.record.id)).toEqual(["D3", "D2", "D1"])
  expect(() => preview(done, { ...d, id: "duplicate" })).toThrow(/No change/)
  expect(() => preview(state, { ...d, source: { ...src, author: ta }, actor: ta })).toThrow(/permission/)
  const held = recordPost(state, S1, "disputed", "flag", "exam office")
  expect(() => preview(held, d)).toThrow(/resolve/)
})
it("explicit paired sections are parsed together without guessing a split instruction", () => {
  for (const s of ["Sections A and B meet in C302.", "Section A & B at 15:00.", "A、B 班去 C302。"])
    expect(extract(s).scope, s).toEqual(["A", "B"])
  for (const s of ["Section A at 14:00. Section B at 15:00.", "A 班上午，B 班下午。"])
    expect(extract(s).scope, s).toEqual([])
})
