import { expect, it } from "vitest"
import { blank, type Report } from "../src/study/tasks"
import { review } from "../src/study/reports"

function participant(): Report {
  const x = {
    ...blank("X", "P"),
    answers: { time: "15:00", room: "305", bring: "student ID" },
    planMs: 11400,
    sourceMs: 3100,
    chosen: 3,
  }
  const y = { ...blank("Y", "P"), opened: true, planMs: 3200, sourceMs: 3205, chosen: 1 }
  return { version: "lab-1", group: "P", code: "QQQA", attempts: [x, y], difficulty: "" }
}
function maintainer() {
  return {
    version: "maint-1",
    role: "Student volunteer",
    setupSeconds: { canon: null, pin: 52 },
    first: "canon",
    rows: Array.from({ length: 6 }, (_, i) => ({
      task: i < 3 ? "U" : "V",
      method: i < 3 ? "canon" : "pin",
      step: 1 + (i % 3),
      ms: i < 3 ? 9500 : 11500,
      errors: 0,
      help: false,
      manual: false,
      completed: true,
    })),
  }
}
it("an interrupted first step has no plan credit or timeout, an interrupted second step keeps the plan", () => {
  const x = participant(),
    y = participant()
  y.code = "QQQB"
  x.attempts[0] = { ...x.attempts[0], reason: "Interface interrupted", sourceMs: null, chosen: null }
  y.attempts[0] = { ...y.attempts[0], reason: "Interface interrupted", sourceMs: 3000, chosen: null }
  const result = review([x, y])
  expect(result.groups[0]).toMatchObject({
    started: 2,
    plans: 1,
    sources: 0,
    interrupted: 2,
    planInterrupted: 1,
    sourceInterrupted: 1,
    planTimeouts: 0,
    sourceTimeouts: 0,
    verificationMedianSeconds: null,
  })
  expect(result.groups[1]).toMatchObject({ started: 2, sources: 2, plans: 0 })
})
it("analysis rejects repeats, cross-assignment, invalid timestamps, missing attempts and inconsistent phases", () => {
  const s = participant(),
    m = maintainer()
  expect(() => review([s, s])).toThrow(/Duplicate/)
  expect(() => review([m, m])).toThrow(/Duplicate/)
  for (const bad of [
    { sourceMs: 30001 },
    { planMs: -1 },
    { late: true },
    { answers: {} },
    { method: "canon" },
    { task: "Y" },
    { timeout: true },
    { sourceMs: null },
    { opened: true },
  ]) {
    expect(() => review([{ ...s, attempts: [{ ...s.attempts[0], ...bad }] }])).toThrow(/Invalid/)
  }
  for (const invalid of [
    null,
    123,
    {},
    { ...s, attempts: [] },
    { ...m, rows: m.rows.slice(0, 5) },
    { ...m, role: "private name" },
  ])
    expect(() => review([invalid])).toThrow(/Invalid/)
})
it("no raw answers, custom fields or codes survive aggregation and incomplete maintenance has no saving", () => {
  const s = participant(),
    m = maintainer()
  s.attempts[1].answers.bring = "sensitive candidate"
  m.rows[4].completed = false
  const r = review([s, m])
  expect(JSON.stringify(r)).not.toMatch(/QQQA|sensitive candidate|student ID/)
  expect(r.maintainers[0].extraSeconds).toBeNull()
  expect(review([maintainer()]).maintainers[0]).toMatchObject({ extraSeconds: -6, perUpdate: -2 })
  expect(review([m]).participants).toBe(0)
})
