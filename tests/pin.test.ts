import { expect, it } from "vitest"
import { initial, M6, recordPost, S1, teacher, makeSource } from "../src/demo/scenario"
import { examplePin, inspectPin, savedAt, nonOriginal, pinTrail } from "../src/core/pin"
import { decisionLabel, summary } from "../src/core/read"
import { replay } from "../src/core/replay"
import { preview } from "../src/core/write"
const now = "2026-12-21T01:00:00Z"
it("a historically accurate pin can have six correct answers and one superseded reference", () => {
  const start = initial(),
    text = examplePin(start, 2)
  const before = JSON.stringify(start)
  expect(inspectPin(start, text)).toMatchObject({
    matches: 5,
    sourceChanges: 0,
    differences: [{ key: "B.time", status: "changed", was: "14:00 (D1)", now: "16:00 (D3)" }],
  })
  const end = recordPost(start, M6, "D6")
  expect(inspectPin(end, text)).toMatchObject({
    count: 2,
    matches: 6,
    sourceChanges: 1,
    differences: [{ key: "B.time", status: "newSource", was: "14:00 (D1)", now: "14:00 (D6)" }],
  })
  expect(inspectPin(end, summary(end, now).replaceAll("\n", "\r\n"))).toMatchObject({
    matches: 6,
    sourceChanges: 0,
    differences: [],
  })
  expect(JSON.stringify(start)).toBe(before)
})
it("a saved copy follows only the requested field through the intervening decisions", () => {
  const s = recordPost(initial(), M6, "D6")
  const trail = pinTrail(s, 2, "B.time")
  expect(trail.map((t) => [t.proof.record.id, t.proof.entry.value, t.atPin, t.current])).toEqual([
    ["D1", "14:00", true, false],
    ["D3", "16:00", false, false],
    ["D6", "14:00", false, true],
  ])
  expect(trail.every((t) => t.proof.record.entries.length === 1 && t.proof.record.actor.id === "")).toBe(
    true,
  )
  expect(pinTrail(s, 2, "A.time").map((t) => t.proof.record.id)).toEqual(["D1"])
  expect(pinTrail(s, 3, "B.time").map((t) => t.proof.record.id)).toEqual(["D3", "D6"])
  expect(pinTrail(s, 5, "B.time")).toEqual([])
})
it("a pin cannot show a held field as current or expose a section-only notice", () => {
  const held = recordPost(initial(), S1, "C4", "flag", "Office notice")
  const before = pinTrail(held, 3, "B.time")
  expect(before.map((t) => t.proof.record.id)).toEqual(["D3", "C4"])
  expect(before.every((t) => !t.current)).toBe(true)
  expect(pinTrail(held, 4, "B.time").map((t) => t.atPin)).toEqual([true, true])
  const s = initial()
  s.log[1].source.audience = ["A"]
  s.log[1].source.url = "https://example.org/restricted"
  const redacted = pinTrail(s, 2, "A.room")[0].proof.record
  expect(redacted.source.text).toBe("")
  expect(redacted.source.url).toBeUndefined()
  expect(redacted.source.author).toBeNull()
})
it("scope, evidence, event, content and history all have to match", () => {
  const s = initial(),
    copy = examplePin(s, 2)
  for (const text of [
    copy.replace("14:00", "17:00"),
    copy.replace("D1", "D6"),
    copy.replace("B204", "C327"),
    copy.replace("#2", "#3"),
    copy.replace("#2", "#900000"),
    copy.replace("2027-01-15", "2027-01-16"),
    copy.split("\n").slice(1).join("\n"),
    "trust me\n" + copy,
    summary(s, now, ["B"]),
    copy + " extra line",
  ])
    expect(inspectPin(s, text)).toBeUndefined()
  expect(inspectPin(replay(s.course, s.log.slice(1)), copy)).toBeUndefined()
  expect(inspectPin(replay({ ...s.course, channel: "elsewhere" }, s.log), copy)).toBeUndefined()
  for (const count of [-1, 0, 2.2, Infinity, 99999999]) expect(savedAt(s, count)).toBeUndefined()
})
it("unsettled fields never count as correct even for a current snapshot", () => {
  const s = initial(),
    held = recordPost(s, S1, "C4", "flag", "Office notice")
  for (const count of [2, 3, 4])
    expect(inspectPin(held, examplePin(held, count))).toMatchObject({
      matches: 5,
      differences: [{ key: "B.time", status: "unresolved", now: "On hold" }],
    })
  const active = summary(held, now)
  expect(active).toContain("on hold")
  expect(active).not.toContain("16:00")
})
it("a summary does not expose private links or reuse the first digits of interaction IDs", () => {
  const s = initial()
  s.log[1].source.url = "https://example.org/private-room"
  s.log[1].source.audience = ["A"]
  const both = summary(s, now)
  expect(both).not.toContain("private-room")
  expect(summary(s, now, ["A"])).toContain("private-room")
  expect(inspectPin(s, both)?.matches).toBe(6)
  expect(JSON.stringify(inspectPin(s, both))).not.toContain("private-room")
  s.log[0].id = "10203040506070809101"
  s.log[1].id = "10203040506070809102"
  expect(decisionLabel(s, s.log[0].id)).toBe("Ref 1")
  expect(decisionLabel(s, s.log[1].id)).toBe("Ref 2")
  expect(summary(s, now)).not.toContain("102030")
})
it("saved pins cannot be cited as original staff decisions", () => {
  const s = initial()
  const source = makeSource("reused", examplePin(s, 2), teacher, now)
  expect(() =>
    preview(s, {
      id: "bad",
      actor: teacher,
      source,
      at: now,
      intent: "publish",
      changes: [{ section: "B", field: "time", value: "14:00" }],
    }),
  ).toThrow(nonOriginal)
})
