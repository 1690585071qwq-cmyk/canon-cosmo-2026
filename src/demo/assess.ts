import { cases, type NoticeCase } from "../../tests/fixtures/notices"
import { check } from "../core/read"
import { initial, makeSource, teacher, ta, student } from "./scenario"
import { snapshot } from "../core/replay"
const actors = { Teacher: teacher, TA: ta, Student: student }
export function assess([id, writer, text, expected]: NoticeCase) {
  const source = makeSource(id, text, actors[writer], "2026-12-18T07:10:00Z")
  const state = initial()
  const before = snapshot(state)
  const flags = check(state, source, "B").filter((r) => r.status === "unconfirmed")
  const actual = Object.fromEntries(flags.map((r) => [r.field, r.claim]))
  const exact =
    Object.keys(actual).length === Object.keys(expected).length &&
    Object.entries(expected).every(([field, value]) => actual[field] === value)
  if (JSON.stringify(before) !== JSON.stringify(snapshot(state)))
    throw Error("A read changed the course.")
  return { id, writer, text, expected, actual, exact }
}
export function audit() {
  const rows = cases.map(assess)
  const active = rows.filter((r) => Object.keys(r.expected).length)
  const quiet = rows.filter((r) => !Object.keys(r.expected).length)
  return {
    total: rows.length,
    exact: rows.filter((r) => r.exact).length,
    expectedWarnings: active.length,
    correctWarnings: active.filter((r) => r.exact).length,
    expectedQuiet: quiet.length,
    falseWarnings: quiet.filter((r) => !r.exact).length,
    rows,
  }
}
