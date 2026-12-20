import { it, expect } from "vitest"
import * as fc from "fast-check"
import { extract, similarity } from "../src/extract"
import { check, summary, disputeReview } from "../src/core/read"
import { preview, commit, stale } from "../src/core/write"
import { replay, snapshot } from "../src/core/replay"
import {
  sections,
  keys,
  selections,
  type State,
  type Intent,
  type Actor,
  type Source,
  type Values,
} from "../src/core/model"
import {
  actor,
  exam,
  initial,
  lead,
  makeSource,
  recordPost,
  second,
  student,
  ta,
  teacher,
  fromPost,
} from "../src/demo/scenario"
import { M1, M2, M3, M4, M5, M6, N1, S1, afterThree, afterReturn, repost } from "./fixtures/expected"

const now = "2026-12-19T08:30:00Z"
function draft(
  s: State,
  id: string,
  who: Actor,
  values: Values,
  intent: Intent = "publish",
  source?: Source,
) {
  return preview(s, {
    id,
    actor: who,
    changes: selections(["B"], values),
    at: now,
    source: source ?? makeSource(id, "", who, now, "manual"),
    intent,
    reason: "Exam office checked",
  })
}
function verify(s: State, expected: typeof afterThree) {
  expect(s.issues).toEqual([])
  for (const key of keys) {
    const c = s.cells[key],
      p = c.current!
    expect([p.entry.value, p.record.id, p.record.source.id, c.revision]).toEqual(expected[key])
    expect(c.status).toBe("confirmed")
    expect(c.disputes).toEqual([])
  }
}
function statuses(s: State, section: "A" | "B", msg = M4 as Source) {
  return check(s, msg, section).map((x) => x.status)
}
function orders<T>(items: T[]): T[][] {
  if (!items.length) return [[]]
  return items.flatMap((item, i) =>
    orders(items.filter((_, j) => i !== j)).map((rest) => [item, ...rest]),
  )
}
it("T1 · a template edit is a new decision even with 37/43 matching trigrams", () => {
  const template = (t: string) => "CS101 midterm Friday " + t + " Hall A Bring one A4 sheet"
  expect(similarity(template("14:00"), template("16:00"))).toEqual({
    left: 40,
    right: 40,
    common: 37,
    union: 43,
    score: 37 / 43,
  })
  let state = replay(exam, [])
  for (const t of ["14:00", "15:00", "16:00"]) {
    const msg = makeSource(t, template(t), teacher, now)
    state = commit(
      state,
      draft(state, t, teacher, { time: extract(msg.text).values.time }, "publish", msg),
      teacher,
      now,
    )
  }
  expect(state.cells["B.time"].current).toMatchObject({
    record: { source: { id: "16:00" } },
    entry: { value: "16:00", supersedes: "15:00" },
  })
})
it("T2 · parse and explicitly confirm original, shared room and exception", () => {
  const s = initial()
  verify(s, afterThree)
  expect(s.log.map((x) => x.entries.length)).toEqual([6, 2, 1])
  const p = preview(s, {
    id: "all",
    actor: teacher,
    at: now,
    changes: selections(sections, { time: "15:00" }),
    source: makeSource("all", "", teacher, now, "manual"),
    intent: "publish",
  })
  expect(p.items.map((x) => [x.previous, x.old])).toEqual([
    ["D1", "14:00"],
    ["D3", "16:00"],
  ])
})
it("T3 · the same repost has section-specific edits and checking is read-only", () => {
  const s = initial(),
    copy = structuredClone(s)
  for (const section of sections) expect(statuses(s, section)).toEqual(repost[section])
  expect(s).toEqual(copy)
})
it("T4 · rumors do not write and restoring the time creates new evidence", () => {
  const s = initial(),
    copy = structuredClone(s)
  expect(statuses(s, "B")).toEqual(repost.B)
  for (const text of [M5.text, "听说 B 班 17:00 考"]) {
    expect(check(s, { ...M5, text }, "B")[0]).toMatchObject({
      status: "unverified",
      claim: "17:00",
      current: { entry: { value: "16:00" } },
    })
  }
  expect(s).toEqual(copy)
  const end = recordPost(s, M6, "D6")
  verify(end, afterReturn)
  expect(statuses(end, "B")[0]).toBe("reconfirmed")
  expect(statuses(end, "A")[0]).toBe("matches")
})
it("T5 · roles and course grants rechecked at commit and no implicit administrator rights", () => {
  const s = initial()
  expect(() => draft(s, "ta", ta, { time: "15:00", room: "C300" })).toThrow(/permission/)
  const p = draft(s, "ta", ta, { room: "C300" })
  expect(commit(s, p, ta, now).cells["B.room"].current!.entry.value).toBe("C300")
  for (const testActor of [
    student,
    actorWithNoSection(),
    actor("Administrator"),
    { ...teacher, courseId: "other" },
  ]) {
    expect(() => draft(s, "t", testActor, { time: "15:00" })).toThrow()
    expect(() => commit(s, p, testActor, now)).toThrow()
  }
  expect(() => commit(s, p, { ...ta, role: "Student" }, now)).toThrow(/permission/)
  expect(statuses(s, "B", { ...M5, kind: "forward" } as Source)[0]).toBe("unverified")
  function actorWithNoSection(): Actor {
    return { ...teacher, sections: ["A"] }
  }
})
it.each(["16:00", "15:00"])("T6 · lead decides %s and closes all seen evidence", (value) => {
  const s = initial(),
    held = recordPost(s, S1, "C1", "flag", "Exam office differs")
  expect(held.log.at(-1)?.entries[0]).toMatchObject({ against: "D3", supersedes: null })
  expect(statuses(held, "B", N1)).toEqual(["hold", "missing", "missing"])
  expect(statuses(held, "A")).toEqual(repost.A)
  for (const a of [teacher, student, ta])
    expect(() => draft(held, "r", a, { time: value }, "resolve")).toThrow()
  expect(() => draft(held, "overwrite", teacher, { time: "17:00" })).toThrow(/resolve/)
  const r = draft(held, "R1", lead, { time: value }, "resolve"),
    done = commit(held, r, lead, now)
  expect(done.cells["B.time"]).toMatchObject({
    status: "confirmed",
    revision: 4,
    disputes: [],
    current: { record: { id: "R1" }, entry: { value, resolves: ["C1"], supersedes: "D3" } },
  })
  expect(() => recordPost(done, S1, "again", "flag", "different")).toThrow()
  const later = commit(done, draft(done, "again", teacher, { time: "14:00" }), teacher, now)
  expect(later.cells["B.time"].current?.entry.supersedes).toBe("R1")
  for (const order of orders(done.log)) expect(snapshot(replay(exam, order))).toEqual(snapshot(done))
})
it("T6 · rejects same-value, unsupported, old, pasted and third-party disputes", () => {
  const s = initial()
  for (const invalid of [
    { author: student },
    { author: ta },
    { kind: "paste" as const },
    { sent: M1.sent },
    { text: "Section B 16:00" },
    { text: "Section B 15:00 or 13:00" },
  ])
    expect(() => recordPost(s, { ...S1, ...invalid }, "c", "flag", "reason")).toThrow()
  expect(() => draft(s, "c", teacher, { time: "15:00" }, "flag", S1)).toThrow()
})
it("T6 · dispute previews distinguish a new hold, keeping the old time, and adopting a candidate", () => {
  const start = initial()
  const proposal = draft(start, "C1", second, { time: "15:00" }, "flag", S1)
  expect(disputeReview(start, proposal.items[0], "flag")).toEqual({
    rows: [
      { kind: "Published", value: "16:00", ref: "D3" },
      { kind: "Candidate", value: "15:00", ref: "This notice" },
    ],
    outcome: "Put this field on hold",
  })
  const held = commit(start, proposal, second, now)
  const keep = draft(held, "R1", lead, { time: "16:00" }, "resolve")
  const extra = recordPost(held, N1, "C2", "flag", "second opinion")
  const early = disputeReview(extra, keep.items[0], "resolve")
  expect(early.rows.map((r) => r.ref)).toEqual(["D3", "C1"])
  expect(early.outcome).toBe("Keep 16:00")
  expect(() => commit(extra, keep, lead, now)).toThrow(stale)
  const adopt = draft(extra, "R2", lead, { time: "15:30" }, "resolve")
  const latest = disputeReview(extra, adopt.items[0], "resolve")
  expect(latest.rows.map((r) => [r.value, r.ref])).toEqual([
    ["16:00", "D3"],
    ["15:00", "C1"],
    ["15:30", "C2"],
  ])
  expect(latest.outcome).toBe("Adopt 15:30")
})
it("T7 · retries, message edits, racing writers and stale resolution previews", () => {
  const s = initial()
  const first = draft(s, "a", teacher, { time: "12:00" }),
    other = draft(s, "b", second, { room: "R200", time: "13:00" })
  const saved = commit(s, first, teacher, now)
  expect(commit(saved, first, teacher, now)).toBe(saved)
  expect(() => commit(saved, other, second, now)).toThrow(stale)
  expect(saved.cells["B.room"]).toEqual(s.cells["B.room"])
  expect(saved.cells["B.time"].disputes).toHaveLength(0)
  const edit = { ...M3, version: "2", sent: now, text: "Section B only, 13:00." }
  expect(statuses(s, "B", edit)[0]).toBe("unconfirmed")
  const held = recordPost(s, S1, "c", "flag", "reason")
  const p = draft(held, "r", lead, { time: "16:00" }, "resolve")
  const next = recordPost(held, N1, "new", "flag", "second opinion")
  expect(() => commit(next, p, lead, now)).toThrow(stale)
  const end = commit(next, draft(next, "r2", lead, { time: "15:30" }, "resolve"), lead, now)
  expect(end.cells["B.time"].current?.entry.resolves).toEqual(["c", "new"])
  expect(() => commit(s, first, teacher, "2026-12-19T09:00:00Z")).toThrow(stale)
})
for (const final of [true, false]) {
  const start = initial(),
    log = (final ? recordPost(start, M6, "D6") : start).log
  const tests = orders(log)
  if (tests.length !== (final ? 24 : 6)) throw Error("Permutation count")
  for (const order of tests) {
    it((final ? "T8a" : "T8b") + " · " + order.map((r) => r.id).join(" "), () => {
      for (let i = 0; i <= order.length; i++) {
        const prefix = order.slice(0, i),
          ids = prefix.map((r) => r.id),
          s = replay(exam, prefix)
        for (const k of keys) {
          const head = s.cells[k].current?.record
          if (head) expect(ids).toContain("D1")
          if (head?.id === "D6") expect(ids).toContain("D3")
          if (!ids.includes("D1") && prefix.some((r) => r.entries.some((e) => e.key === k)))
            expect(s.cells[k].status).toBe("pending")
        }
        if (ids.includes("D6") && !ids.includes("D3")) expect(s.cells["B.time"].status).toBe("pending")
      }
      const s = replay(exam, order),
        copy = structuredClone(s)
      verify(s, final ? afterReturn : afterThree)
      expect(statuses(s, "A")).toEqual(repost.A)
      expect(statuses(s, "B")).toEqual(final ? ["reconfirmed", "changed", "matches"] : repost.B)
      expect(s).toEqual(copy)
    })
  }
}
it("T9 · missed sync is local to the selected, authenticated newer post", () => {
  const s = initial(),
    copy = structuredClone(s)
  expect(statuses(s, "B")[0]).toBe("changed")
  expect(check(s, N1, "B")[0]).toMatchObject({
    status: "unconfirmed",
    claim: "15:30",
    current: { entry: { value: "16:00" } },
  })
  for (const input of [
    { ...N1, author: student },
    { ...N1, sent: null },
    { ...N1, kind: "forward" as const },
    { ...N1, text: "15:30" },
  ])
    expect(statuses(s, "B", input)[0]).toBe("unverified")
  expect(s).toEqual(copy)
  const end = recordPost(s, N1, "n")
  verify(end, { ...afterThree, "B.time": ["15:30", "n", "N1", 3] })
})
it("T10 · snapshots distinguish evidence, hide private links and withhold disputed times", () => {
  const s = initial()
  expect(summary(s, now)).toContain("Time 16:00")
  const original = summary(recordPost(s, M6, "D6"), now)
  expect(original).toMatch(/14:00 .*D1.*\n.*14:00 .*D6/)
  const held = recordPost(s, S1, "C1", "flag", "different")
  expect(summary(held, now)).toContain("on hold")
  expect(summary(held, now)).not.toContain("16:00")
  const restricted = recordPost(
    s,
    { ...N1, url: "https://example.test/private", audience: ["B"] },
    "dst",
  )
  expect(summary(restricted, now)).not.toContain("private")
  expect(summary(restricted, now, ["B"])).toContain("private")
})
it("manual fallback, exact spans, foreign data and broken dependencies fail safely", () => {
  expect(extract("B 班那场往后挪到四点，地方不变哈").values).toEqual({})
  expect(extract("14:00 or 14:00").spans.time).toBeUndefined()
  expect(extract("你明天 14:00 去补考").values).toEqual({})
  const text = "🎓 Section B at １５:０５. Room B204"
  const span = extract(text).spans.room!
  expect(text.slice(span.start, span.end)).toBe("B204")
  const s = initial(),
    copy = structuredClone(s.log)
  copy[2].entries[0].supersedes = "D3"
  const bad = replay(exam, copy)
  expect(bad.cells["B.time"].status).toBe("pending")
  expect(bad.cells["A.time"].status).toBe("confirmed")
  expect(replay({ ...exam, space: "another" }, s.log).log).toEqual([])
})
it("generated cases · arbitrary section times stay local and idempotent", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 1439 }).filter((n) => n !== 960),
      (n) => {
        const s = initial(),
          time = String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0")
        const f = draft(s, "different", teacher, { time }),
          r = commit(s, f, teacher, now)
        expect(r.cells["B.time"].current?.entry.value).toBe(time)
        expect(r.cells["A.time"]).toEqual(s.cells["A.time"])
        expect(snapshot(replay(exam, [...r.log, ...r.log].reverse()))).toEqual(snapshot(r))
      },
    ),
    { numRuns: 250, seed: 20261220 },
  )
})
