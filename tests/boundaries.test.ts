import { it, expect } from "vitest"
import { check, summary } from "../src/core/read"
import { preview, commit } from "../src/core/write"
import { selections, type Source } from "../src/core/model"
import { replay } from "../src/core/replay"
import { extract } from "../src/extract"
import {
  exam,
  initial,
  M4,
  N1,
  M6,
  S1,
  recordPost,
  teacher,
  makeSource,
  second,
} from "../src/demo/scenario"

const now = "2026-12-19T12:00:00Z"
it("a stored confirmation never follows edits to the caller's source, permissions or preview", () => {
  const s = initial()
  const m = structuredClone(N1)
  const who = m.author!
  const p = preview(s, {
    id: "manual",
    actor: who,
    source: m,
    at: now,
    changes: selections(["B"], { time: "15:30" }),
    intent: "publish",
  })
  m.text = "Section B starts at 19:30."
  expect(p.source.text).toBe(N1.text)
  const result = commit(s, p, who, now)
  p.source.text = "I changed my mind"
  who.role = "TA"
  expect(result.log.at(-1)?.source.text).toBe(N1.text)
  expect(result.log.at(-1)?.source.author?.role).toBe("Teacher")
})
it("private proof and author identifiers stay out of the comparison payload", () => {
  const src: Source = {
    ...N1,
    text: "Section B starts at 15:30. Private appendix.",
    audience: [],
    url: "https://example.test/private",
  }
  const s = recordPost(initial(), src, "decision")
  const out = check(s, M4, "B")
  expect(out[0].current?.entry.value).toBe("15:30")
  expect(JSON.stringify(out)).not.toMatch(/Private appendix|example.test|instructor/)
  expect(summary(s, now)).not.toContain("private")
  expect(() => check(s, src, "A")).toThrow()
})
it("an explicit section on an original cannot silently expand to both sections", () => {
  const s = initial()
  const draft = {
    id: "x",
    actor: teacher,
    at: now,
    source: N1,
    changes: selections(["A", "B"], { time: "15:30" }),
    intent: "publish" as const,
  }
  expect(() => preview(s, draft)).toThrow(/section/i)
  expect(() => preview(s, { ...draft, source: M6 })).toThrow(/section/i)
})
it("new evidence for a different exam or ambiguous time never flags the configured midterm", () => {
  for (const text of [
    "Section B final exam at 15:30",
    "CS102 midterm Section B at 15:30",
    "Section B starts at 15:30 or four",
    "B 班期末考试 15:30",
    "B 班 15:30 或四点",
    "Section B is not at 15:30.",
  ]) {
    const src = { ...N1, text }
    expect(extract(text).values.time, text).toBeUndefined()
    expect(check(initial(), src, "B")[0].status).not.toBe("unconfirmed")
  }
})
it("independent previews survive an unrelated commit and duplicate operation IDs reject new content", () => {
  const s = initial()
  const p = preview(s, {
    id: "u",
    actor: second,
    at: now,
    source: makeSource("draft", "", second, now, "manual"),
    changes: selections(["A"], { room: "Lab 2" }),
    intent: "publish",
  })
  const result = commit(recordPost(s, N1, "n"), p, second, now)
  expect(result.cells["B.time"].current?.entry.value).toBe("15:30")
  expect(result.cells["B.room"].current?.entry.value).toBe("B204")
  expect(result.cells["A.room"].current?.entry.value).toBe("Lab 2")
  expect(() => commit(result, { ...p, source: { ...p.source, text: "modified" } }, second, now)).toThrow(
    /reused/i,
  )
})
it("bad references and colliding IDs quarantine only affected evidence, including after rebuilding", () => {
  const s = initial()
  const wrong = structuredClone(s.log)
  wrong[2].entries[0].supersedes = "D2"
  expect(replay(exam, wrong).cells["B.time"].status).toBe("pending")
  const held = recordPost(s, S1, "flag", "flag", "exam office")
  const collision = structuredClone(held.log.at(-1)!)
  collision.entries[0].value = "12:30"
  const corrupt = replay(exam, [collision, ...held.log])
  expect(corrupt.issues.length).toBeGreaterThan(0)
  expect(corrupt.cells["B.time"].status).toBe("pending")
  expect(replay(exam, corrupt.log).cells["B.time"].status).toBe("pending")
  expect(corrupt.cells["A.time"].status).toBe("confirmed")
  expect(corrupt.cells["B.room"].status).toBe("confirmed")
})
