import { it, expect } from "vitest"
import { audit } from "../scripts/assess"

it("warns on the exact fields of 12 credible newer notices and stays quiet on 24 controls", () => {
  const { rows, expectedWarnings, expectedQuiet } = audit()
  expect(expectedWarnings).toBe(12)
  expect(expectedQuiet).toBe(24)
  expect(new Set(rows.map((x) => x.id)).size).toBe(rows.length)
  expect(rows.filter((r) => !r.exact).map((r) => r.id)).toEqual([])
})
