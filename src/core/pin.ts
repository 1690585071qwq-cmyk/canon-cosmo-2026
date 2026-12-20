import { keys, label, display, sections, type Key, type Field, type Cell, type State } from "./model"
import { summary, decisionLabel, readerProof } from "./read"
import { replay } from "./replay"
import { same } from "../extract"

// The number is an index into this event's append-only commit order, never proof
// of who posted the message. Reconstruct the whole body before comparing it.
export const nonOriginal = "Use an original notice. A saved pin is for checking only."
export const resemblesPin = (text: string) => /Canon snapshot\b/i.test(text)
const normalized = (text: string) =>
  text
    .trim()
    .replace(/\r\n/g, "\n")
    .replace(
      /^(?:Saved\. Review before copying|Already saved\. Current snapshot) · both sections in this channel\. Update the pin manually\.\n/,
      "",
    )
export function savedAt(state: State, count: number) {
  if (!Number.isSafeInteger(count) || count < 1 || count > state.log.length) return
  const result = replay(state.course, state.log.slice(0, count))
  if (result.issues.length) return
  return result
}
export function examplePin(state: State, count: number) {
  const past = savedAt(state, count)
  return past ? summary(past, past.log[count - 1].confirmed) : ""
}

// Keep the field as seen in the pin, then only its subsequent changes. Include
// challenges even if a ruling later kept the same value. This is a shared view.
export function pinTrail(state: State, count: number, key: Key) {
  const past = savedAt(state, count)
  if (!past || state.issues.length || state.cells[key].status === "pending") return []
  const cell = past.cells[key]
  const baseline = new Set([cell.current, ...cell.disputes].map((p) => p?.record.id))
  return state.log.flatMap((record, index) => {
    if (index < count && !baseline.has(record.id)) return []
    const entry = record.entries.find((e) => e.key === key)
    if (!entry) return []
    return [
      {
        atPin: index < count,
        current:
          state.cells[key].status === "confirmed" && state.cells[key].current?.record.id === record.id,
        proof: readerProof({ record, entry }, sections),
      },
    ]
  })
}
function rowValue(state: State, cell: Cell) {
  if (cell.status === "hold") return "On hold"
  if (cell.status !== "confirmed" || !cell.current) return "Awaiting evidence"
  return display(cell.current.entry.value) + " (" + decisionLabel(state, cell.current.record.id) + ")"
}
export function inspectPin(state: State, text: string) {
  const pin = normalized(text)
  const match = pin.match(
    /\nCanon snapshot #([1-9]\d{0,8}) · (\d{1,2} [a-zA-Z]{3,4}, \d\d:\d\d) UTC\+8\. Review before pinning\.$/,
  )
  if (!match || state.issues.length) return
  const count = Number(match[1]),
    past = savedAt(state, count)
  if (!past) return
  const checkpoint = past.log[count - 1].confirmed
  const expected = summary(past, checkpoint)
  // A copy can be made later than the last decision. Disregard only the generated
  // time. All values, evidence references, scope, date and warnings must match.
  const body = (s: string) => s.slice(0, s.lastIndexOf("\nCanon snapshot"))
  if (body(pin) !== body(expected)) return
  const rows = keys.map((key) => {
    const previous = past.cells[key],
      current = state.cells[key]
    const field = key.slice(2) as Field
    const status =
      current.status !== "confirmed" || !current.current
        ? "unresolved"
        : previous.status !== "confirmed" || !previous.current
          ? "settled"
          : !same(field, previous.current.entry.value, current.current.entry.value)
            ? "changed"
            : previous.current.record.id !== current.current.record.id
              ? "newSource"
              : "current"
    return {
      key,
      name: key[0] + " · " + label[field],
      status,
      was: rowValue(past, previous),
      now: rowValue(state, current),
    }
  })
  const matches = rows.filter((r) => r.status === "current" || r.status === "newSource").length
  const sourceChanges = rows.filter((r) => r.status === "newSource").length
  const differences = rows.filter((r) => r.status !== "current")
  return { rows, count, matches, sourceChanges, differences }
}
export const unmatchedPin =
  "Cannot match this copy. Use a full two-section Canon snapshot from this event. Check edited or partial copies with staff."
export const auditNote =
  "Checks values and references against saved decisions only. Sender and copy time are unverified."
