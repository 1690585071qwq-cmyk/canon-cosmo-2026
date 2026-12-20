import { expect, it } from "vitest"
import { firstUse, receipt } from "../src/app/try/session"
import { inspectPin } from "../src/core/pin"

it("replays the independent walk from the unedited D2 snapshot and a new D6 decision", () => {
  const a = firstUse(),
    b = firstUse()
  const before = JSON.stringify(a.state)
  const check = inspectPin(a.state, a.pin)!
  expect(check.matches).toBe(6)
  expect(check.differences.map((r) => [r.key, r.status])).toEqual([["B.time", "newSource"]])
  expect(a.state.cells["A.time"].current?.record.source.id).toBe("M1")
  expect(a.state.cells["B.time"].current?.record.source.id).toBe("M6")
  expect(JSON.stringify(a.state)).toBe(before)
  expect(a).toEqual(b)
  expect(a.state).not.toBe(b.state)
})

it("a participant sees exactly what can be copied, with a private default and a single permissions line", () => {
  const f = new FormData()
  f.set("why", "不确定\n许可：其他文字\u202e")
  f.set("extra", "unrequested")
  const r = receipt({ code: "TEST0000", at: 105 }, f, [], 2200)
  expect(r).toContain("页面计时：2 秒")
  expect(r).toContain("理由：不确定 许可：其他文字")
  expect(r.match(/^许可：.*$/gm)).toEqual(["许可：仅供内部改进"])
  expect(r).not.toContain("unrequested")
  expect(r.split("\n")).toHaveLength(10)
})
