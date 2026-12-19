import { afterReturn, afterThree, repost } from "../../tests/fixtures/expected"
import { keys, type RecordEvent } from "../core/model"
import { replay } from "../core/replay"
import { check } from "../core/read"
import { initial, exam, recordPost, M4, M6 } from "./scenario"
import { audit } from "./assess"

const records = recordPost(initial(), M6, "D6").log
const byId = new Map(records.map((r) => [r.id, r]))
function permutations(remaining: string[]): string[][] {
  if (!remaining.length) return [[]]
  return remaining.flatMap((id, i) =>
    permutations(remaining.filter((_, j) => i !== j)).map((tail) => [id, ...tail]),
  )
}
export function replayStep(ids: string[], count: number) {
  const returnTime = ids.includes("D6")
  const log: RecordEvent[] = ids.slice(0, count).map((id) => {
    const record = byId.get(id)
    if (!record) throw Error("Unknown sample decision")
    return record
  })
  const state = replay(exam, log)
  const expected = returnTime ? afterReturn : afterThree
  const fields = keys.map((key) => {
    const cell = state.cells[key],
      proof = cell.status === "confirmed" ? cell.current : null
    const result = proof
      ? [proof.entry.value, proof.record.id, proof.record.source.id, cell.revision]
      : []
    const exact =
      !!proof &&
      proof.record.source.version === "1" &&
      !cell.disputes.length &&
      JSON.stringify(result) === JSON.stringify(expected[key])
    return { key, status: cell.status, actual: result, expected: expected[key], exact }
  })
  const before = JSON.stringify(state)
  const statuses = (s: "A" | "B") => check(state, M4, s).map((r) => r.status)
  const reads = { A: statuses("A"), B: statuses("B") }
  const readOnly = before === JSON.stringify(state)
  const exact =
    readOnly &&
    !state.issues.length &&
    fields.every((f) => f.exact) &&
    JSON.stringify(reads.A) === JSON.stringify(repost.A) &&
    JSON.stringify(reads.B) ===
      JSON.stringify(returnTime ? ["reconfirmed", "changed", "matches"] : repost.B)
  return { ids, count, fields, reads, readOnly, issues: state.issues, exact }
}
// A delivery order is a view of fixed decisions. No new publisher operations occur.
export function runChecks() {
  const orders = [...permutations(["D6", "D1", "D2", "D3"]), ...permutations(["D3", "D2", "D1"])].map(
    (ids) => replayStep(ids, ids.length),
  )
  const notices = audit()
  return { orders, notices }
}
export const sourceExamples = Object.fromEntries(
  records.map((r) => [r.id, { text: r.source.text, role: r.actor.role, source: r.source.id }]),
)
export type Run = ReturnType<typeof runChecks>
