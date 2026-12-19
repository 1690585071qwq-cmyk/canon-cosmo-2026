import {
  fields,
  sections,
  label,
  slot,
  type State,
  type Section,
  type Field,
  type Proof,
  type Values,
  type Source,
} from "./model"
import { check, readerProof } from "./read"
import { same } from "../extract"

// Follow the recorded replacements rather than guessing from wall-clock order.
// An incomplete stream cannot produce a definitive comparison.
function path(state: State, section: Section, field: Field): Proof[] {
  const key = slot(section, field)
  const cell = state.cells[key]
  if (!cell.current || cell.status === "pending") return []
  const trail: Proof[] = []
  const lookup = new Map(state.log.map((record) => [record.id, record]))
  let next: string | null = cell.current.record.id
  while (next !== null && trail.length < state.log.length) {
    const record = lookup.get(next)
    const entry = record?.entries.find((e) => e.key === key)
    if (!record || !entry || record.intent === "flag") return []
    trail.push(readerProof({ record, entry }, sections))
    next = entry.supersedes
  }
  return next === null ? trail.reverse() : []
}
export function comparison(state: State, source: Source, field: Field, override?: Values) {
  const rows = sections.map((section) => {
    const result = check(state, source, section, override)[fields.indexOf(field)]
    const chain = path(state, section, field)
    return {
      section,
      chain,
      status: result.status,
      claim: result.claim,
      options: result.options.map((proof) => readerProof(proof, sections)),
      current: result.status === "hold" ? undefined : chain.at(-1),
    }
  })
  const [a, b] = rows.map((r) => r.current)
  const held = rows.some((r) => r.status === "hold")
  const shared = !!a && !!b && a.record.id === b.record.id
  const equal = !!a && !!b && same(field, a.entry.value, b.entry.value)
  const noun = label[field].toLowerCase()
  const heading = held
    ? "A decision is still open"
    : !a || !b
      ? "Evidence is incomplete"
      : !equal
        ? field === "time"
          ? "Two different start times"
          : field === "room"
            ? "Two different rooms"
            : "Different material requirements"
        : shared
          ? "One decision covers both sections"
          : "Same " + noun + ", different decisions"
  return { heading, rows, shared, equal, held }
}
