import { it, expect } from "vitest"
import { runChecks, replayStep } from "../src/demo/proof"
it("the browser report actually replays all distinct arrivals and flags missing dependencies", () => {
  const r = runChecks()
  expect(new Set(r.orders.map((o) => o.ids.join("/"))).size).toBe(30)
  expect(r.orders.filter((o) => o.ids.length === 3)).toHaveLength(6)
  for (const o of r.orders) {
    expect(o.exact).toBe(true)
    expect(o.readOnly).toBe(true)
    expect(o.fields.every((f) => f.exact)).toBe(true)
  }
  const early = replayStep(["D6", "D1", "D2", "D3"], 3)
  expect(early.exact).toBe(false)
  expect(early.fields.filter((f) => f.status === "pending").map((f) => f.key)).toEqual(["B.time"])
  expect(early.fields.find((f) => f.key === "B.time")?.actual).toEqual([])
  expect(replayStep(["D6", "D2", "D1", "D3"], 4).exact).toBe(true)
  expect(() => replayStep(["fake"], 1)).toThrow("Unknown sample")
})
