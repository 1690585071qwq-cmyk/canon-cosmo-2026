import { expect, it } from "vitest"
import { comparison } from "../src/core/trail"
import { replay } from "../src/core/replay"
import { initial, M4, M6, N1, S1, recordPost, exam } from "../src/demo/scenario"
it("the same displayed time retains different evidence, even with shuffled records", () => {
  const restored = recordPost(initial(), M6, "back")
  const r = comparison(replay(exam, [...restored.log].reverse()), M4, "time")
  expect(r.equal).toBe(true)
  expect(r.shared).toBe(false)
  expect(r.rows.map((r) => r.chain.map((x) => x.record.source.id))).toEqual([["M1"], ["M1", "M3", "M6"]])
  expect(r.rows.map((r) => r.current?.entry.value)).toEqual(["14:00", "14:00"])
  expect(comparison(restored, M4, "room").shared).toBe(true)
  expect(comparison(restored, M4, "bring").rows.every((r) => r.chain.length === 1)).toBe(true)
})
it("a joint view strips single-section quotes and actor IDs, including prior revisions", () => {
  const internal = recordPost(
    initial(),
    {
      ...N1,
      audience: ["B"],
      text: "Section B at 15:30. Staff appendix.",
      url: "https://example.test/private",
    },
    "later",
  )
  const r = comparison(internal, M4, "time")
  expect(r.rows[1].current?.entry.value).toBe("15:30")
  expect(JSON.stringify(r)).not.toMatch(/Staff appendix|private|instructor|other|N1/)
  expect(() => comparison(internal, { ...M4, audience: ["A"] }, "room")).toThrow()
})
it("a dispute or a missing predecessor cannot become a definite answer in the comparison", () => {
  const held = recordPost(initial(), S1, "flag", "flag", "Office schedule conflict")
  const [a, b] = comparison(held, M4, "time").rows
  expect(a.current?.entry.value).toBe("14:00")
  expect(b.current).toBeUndefined()
  expect(b.options[0].entry.value).toBe("15:00")
  const missing = replay(
    exam,
    held.log.filter((r) => r.id !== "D3"),
  )
  expect(comparison(missing, M4, "time").rows[1]).toMatchObject({
    chain: [],
    status: "pending",
    current: undefined,
  })
  expect(comparison(missing, M4, "room").shared).toBe(true)
})
