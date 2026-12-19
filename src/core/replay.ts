import {
  type Course,
  type State,
  type Key,
  type Cell,
  type Proof,
  type RecordEvent,
  courseId,
  sourceId,
  keys,
} from "./model"
const empty = (): Cell => ({ revision: 0, current: null, disputes: [], status: "empty" })
const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x))

// Rebuild each stream from its committed revision and exact dependencies.
// No wall-clock ordering and no re-evaluation of historical role grants.
export function replay(course: Course, records: readonly RecordEvent[]): State {
  const issues: string[] = [],
    byId = new Map<string, RecordEvent>(),
    tainted = new Set<string>(),
    conflicts: RecordEvent[] = []
  const grouped = new Map<Key, Proof[]>(keys.map((k) => [k, []]))
  for (const record of records) {
    if (
      record.courseId !== courseId(course) ||
      record.source.courseId !== record.courseId ||
      record.source.channel !== course.channel
    ) {
      issues.push("Foreign record " + record.id)
      continue
    }
    const prev = byId.get(record.id)
    if (prev && JSON.stringify(prev) !== JSON.stringify(record)) {
      tainted.add(record.id)
      issues.push("Conflicting ID " + record.id)
      conflicts.push(record)
    } else byId.set(record.id, record)
  }
  // Keep both sides of a collision so a second replay cannot resurrect a suspect revision.
  const log = [...byId.values(), ...conflicts]
  for (const record of log)
    for (const entry of record.entries) {
      if (!grouped.has(entry.key)) {
        issues.push("Unknown field " + record.id)
        continue
      }
      grouped.get(entry.key)!.push({ record, entry })
    }
  const cells = {} as State["cells"]
  for (const k of keys) {
    const batch = grouped.get(k)!.sort((a, b) => a.entry.revision - b.entry.revision)
    const cell: Cell = (cells[k] = empty())
    const seenFlags = new Set<string>()
    for (const [idx, proof] of batch.entries()) {
      const { record: r, entry: e } = proof,
        head = cell.current?.record.id ?? null
      const open = cell.disputes.map((d) => d.record.id)
      const parent = r.intent === "flag" ? e.against : e.supersedes
      let reason = ""
      if (tainted.has(r.id) || batch[idx + 1]?.entry.revision === e.revision)
        reason = "Ambiguous revision"
      else if (e.revision !== cell.revision + 1) reason = "Missing revision"
      else if (parent !== head || r.id === parent) reason = "Invalid parent"
      else if (r.intent === "flag") {
        if (
          !head ||
          !e.against ||
          e.supersedes !== null ||
          e.resolves.length ||
          seenFlags.has(sourceId(r.source))
        )
          reason = "Invalid dispute"
      } else if (r.intent === "resolve") {
        if (!head || e.against !== null || !open.length || !sameIds(e.resolves, open))
          reason = "Missing dispute"
      } else if (r.intent !== "publish" || open.length || e.against !== null || e.resolves.length)
        reason = "Invalid publication"
      if (reason) {
        cell.status = "pending"
        issues.push(reason + " at " + r.id + "@" + k)
        break
      }
      if (r.intent === "flag") {
        cell.disputes.push(proof)
        cell.status = "hold"
        seenFlags.add(sourceId(r.source))
      } else {
        cell.current = proof
        cell.disputes = []
        cell.status = "confirmed"
      }
      cell.revision = e.revision
    }
  }
  return { course, log, cells, issues }
}
export function snapshot(state: State) {
  return Object.fromEntries(
    keys.map((k) => {
      const c = state.cells[k]
      return [
        k,
        {
          status: c.status,
          revision: c.revision,
          value: c.current?.entry.value ?? null,
          decision: c.current?.record.id ?? null,
          source: c.current ? sourceId(c.current.record.source) : null,
          open: c.disputes.map((p) => p.record.id).sort(),
        },
      ]
    }),
  )
}
