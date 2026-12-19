import { it, expect } from "vitest"
import { aggregate, allocate, materials, method, score, blank, prompts } from "../src/study/tasks"
import { check } from "../src/core/read"
it("X and Y have equal access and the independently fixed time evidence", () => {
  for (const key of ["X", "Y"] as const) {
    const { chat, source, state } = materials(key)
    expect(chat).toHaveLength(24)
    expect(chat.filter((m) => m.id)).toHaveLength(4)
    const results = check(state, source, prompts[key].section)
    expect(results.map((r) => r.current?.entry.value)).toEqual(
      key === "X" ? ["15:00", "Room 305", "student ID"] : ["09:00", "Lab 3", "lab notebook"],
    )
    expect(results[0].current?.record.source.id).toBe(key === "X" ? "3" : "1")
    expect(method(key, "C")).not.toBe(method(key, "P"))
  }
  for (let n = 1; n <= 10; n++) {
    const plan = allocate(n)
    expect(Math.abs(plan.filter((x) => x === "C").length * 2 - n)).toBeLessThanOrEqual(1)
  }
})
it("scoring · timeouts are retained, independent source score, no successful sample -> null", () => {
  const a = {
    ...blank("X", "C"),
    answers: { time: "15:00", room: "305", bring: "student ID" },
    timeout: true,
    planMs: 60000,
    sourceMs: 4500,
    chosen: 3,
  }
  const b = {
    ...blank("Y", "C"),
    answers: { time: "11:00", room: "", bring: "lab notebook" },
    late: true,
    sourceMs: 30000,
  }
  expect(score(a)).toMatchObject({ plan: false, source: true })
  const data = aggregate([
    { version: "lab-1", code: "test", group: "C", attempts: [a, b], difficulty: "" },
  ])
  expect(data.groups[0]).toMatchObject({
    started: 1,
    time_wrong: 1,
    room_missing: 1,
    verificationMedianSeconds: null,
    planMedianSeconds: null,
  })
  expect(data.groups[1]).toMatchObject({
    started: 1,
    planTimeouts: 1,
    verificationMedianSeconds: 4.5,
    planMedianSeconds: null,
  })
  expect(data.paired.neither).toBe(1)
})
