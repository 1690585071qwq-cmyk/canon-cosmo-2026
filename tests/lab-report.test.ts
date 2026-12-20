import { expect, it } from "vitest"
import { exportSession } from "../scripts/lab-report"
import { stats, receipts, findReceipt } from "../src/demo/lab"
import sessions from "../src/demo/lab-results.json"

const banner = "Canon gateway ready · writes disabled\n"
const { channelTest, ...single } = sessions[0].rows[0]
const event = (patch: Record<string, unknown>) => JSON.stringify({ ...single, ...patch })
it("Lab evidence · every interaction reconciles to a form, a private reply or an explicit failure", () => {
  expect(stats).toMatchObject({
    requests: 51,
    forms: 8,
    replies: 43,
    private: 43,
    writes: 6,
    normal: 41,
    acknowledgements: 51,
    probes: 9,
    absent: 9,
  })
  expect(stats.forms + stats.replies).toBe(receipts.length)
  expect(new Set(receipts.map((r) => r.code)).size).toBe(receipts.length)
  expect(
    receipts
      .filter((r) => r.outcome === "modal")
      .every((r) => r.ackPrivate === null && r.finalPrivate === null && r.match === null),
  ).toBe(true)
  expect(receipts.every((r) => r.ackMs <= r.totalMs && r.ackMs < 3000)).toBe(true)
  expect(receipts.filter((r) => r.delayMs > 0).map((r) => r.delayMs)).toEqual([3500, 3500])
  expect(receipts.filter((r) => r.result === "saved").map((r) => r.role)).toEqual([
    "Teacher",
    "TA",
    "Teacher",
    "Teacher",
    "Teacher",
    "Course lead",
  ])
  expect(findReceipt("2.2")).toMatchObject({ gapSeconds: 340, ackMs: 940, totalMs: 5402 })
  expect(findReceipt("5.15")).toMatchObject({ role: "Student", operation: "pin-text", result: "notice" })
  expect(stats.median).toBe(1487)
  expect(stats.p95).toBe(2289)
  expect(stats.medianAck).toBe(709)
  expect(stats.maxAck).toBe(988)
})
it("Lab evidence · reject personal text, unexpected keys, missing counts and sensitive input without echoing it", () => {
  for (const s of [
    "never-echo",
    event({ token: "never-echo" }),
    event({ operation: "never-echo" }),
    event({ role: "never-echo" }),
    event({ ackMs: 123456789012345678 }),
    event({ count: 2 }),
    event({ match: "never-echo" }),
    event({ channelTest: "never-echo" }),
    event({}) + "\n" + event({}),
  ]) {
    expect(() => exportSession(banner + s)).toThrow(/^Invalid receipt(?!.*never-echo)/)
  }
})
it("Lab evidence · keep failures and empty runs while sorting concurrent replies by receipt number", () => {
  expect(exportSession(banner)).toEqual({ writes: false, rows: [] })
  const report = exportSession(
    banner +
      event({
        count: 2,
        ackMs: null,
        ackPrivate: null,
        match: null,
        finalPrivate: null,
        outcome: "callback-failed",
        result: "none",
      }) +
      "\n" +
      event({}),
  )
  expect(report.rows.map((r) => [r.count, r.outcome])).toEqual([
    [1, "delivered"],
    [2, "callback-failed"],
  ])
})
it("Lab evidence · the public data itself conforms to the limited export format", () => {
  for (const s of sessions) {
    const label = s.writes ? "enabled" : "disabled"
    const log =
      "Canon gateway ready · writes " +
      label +
      "\n" +
      s.rows.map((r) => JSON.stringify({ ...r, channelTest: r.channelTest ?? undefined })).join("\n")
    expect(exportSession(log)).toEqual(s)
  }
})
