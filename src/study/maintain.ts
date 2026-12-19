import { type State, sections, selections, type Section } from "../core/model"
import { makeSource, actor, recordPost, exam } from "../demo/scenario"
import { replay } from "../core/replay"
import { extract } from "../extract"
import { preview, commit } from "../core/write"
export const cases = {
  U: {
    name: "Lecture",
    room: "East 201",
    next: "East 302",
    bring: "campus card",
    time: "10:00",
    newTime: "11:00",
    section: "B",
  },
  V: {
    name: "Training",
    room: "West 101",
    next: "West 203",
    bring: "notebook",
    time: "14:00",
    newTime: "15:00",
    section: "A",
  },
} as const
export type Scenario = keyof typeof cases
export function maintenance(task: Scenario, n: number) {
  const v = cases[task]
  const course = { ...exam, space: "maintenance", label: v.name, event: task }
  const staff = actor("Teacher", "host", course)
  const original = makeSource("0", "Initial setup", staff, "2026-12-01T01:00:00Z", "manual", course)
  const t = original.sent!
  let s = replay(course, [])
  const p = preview(s, {
    actor: staff,
    id: "0",
    intent: "publish",
    source: original,
    at: t,
    changes: selections(sections, { time: v.time, bring: v.bring, room: v.room }),
  })
  s = commit(s, p, staff, t)
  const posts = [
    "Both sections move to " + v.next + ".",
    "Section " + v.section + " starts at " + v.newTime + ".",
    "Section " + v.section + " returns to " + v.time + ".",
  ].map((text, i) =>
    makeSource(String(i + 1), text, staff, "2026-12-0" + (i + 2) + "T01:00:00Z", "official", course),
  )
  const saves = [s]
  for (const source of posts) {
    s = recordPost(s, source, source.id)
    saves.push(s)
  }
  return { before: saves[n], after: saves[n + 1], post: posts[n] }
}
export function pinText(s: State) {
  return sections
    .map((section) => {
      const val = (f: "time" | "room" | "bring") => {
        const p = s.cells[`${section}.${f}`].current!
        return p.entry.value + " (#" + p.record.source.id + ")"
      }
      return section + " · " + val("time") + " · " + val("room") + " · " + val("bring")
    })
    .join("\n")
}
export function differences(before: State, task: Scenario, n: number) {
  const src = maintenance(task, n).post
  const { values, scope } = extract(src.text)
  return selections(scope, values).map(({ section, field, value }) => ({
    section,
    field,
    value,
    old: before.cells[`${section}.${field}`].current?.entry.value,
  }))
}
export type MaintenanceRow = {
  task: Scenario
  method: "pin" | "canon"
  step: number
  ms: number
  errors: number
  help: boolean
  completed: boolean
  manual: boolean
}
export function compareCost(rows: MaintenanceRow[]) {
  const totals = (["pin", "canon"] as const).map((method) => {
    const matches = rows.filter((r) => r.method === method)
    return {
      method,
      seconds: matches.reduce((n, r) => n + r.ms, 0) / 1000,
      correct: matches.filter((r) => r.completed).length,
      first: matches.filter((r) => r.completed && !r.errors).length,
    }
  })
  const extra = totals.every((t) => t.correct === 3)
    ? Math.round((totals[1].seconds - totals[0].seconds) * 1000) / 1000
    : null
  return { totals, extraSeconds: extra, perUpdate: extra === null ? null : extra / 3 }
}
