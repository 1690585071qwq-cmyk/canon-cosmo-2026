import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, expect, it } from "vitest"
import { Ledger, database, transaction, schema, type Tx, type SQL } from "../src/store/postgres"
import { actor, exam, makeSource } from "../src/demo/scenario"
import { preview } from "../src/core/write"
import { selections, sections, type State } from "../src/core/model"
import { summary } from "../src/core/read"
const real = process.env.CANON_TEST_PG === "yes"
const db = real ? null : new PGlite()
const tx: Tx = db ? (fn) => db.transaction((t) => fn(t as SQL)) : transaction
const course = { ...exam, space: "test-" + crypto.randomUUID() }
const writer = actor("Teacher", "t", course),
  store = new Ledger(course, tx)
const build = (s: State, id: string, time: string) => {
  const at = new Date().toISOString()
  return preview(s, {
    id,
    actor: writer,
    at,
    source: makeSource(id, "Both sections at " + time, writer, at, "official", course),
    changes: selections(sections, { time }),
    intent: "publish",
  })
}
beforeAll(async () => {
  if (db) await db.exec(schema)
  else await database().query(schema)
}, 30000)
afterAll(async () => {
  if (db) await db.close()
  else await database().end()
})
it("T7 + T10 · transactions isolate events and reject stale multi-field submissions", async () => {
  const p = build(await store.get(), "first", "13:00")
  await store.draft(p)
  expect((await store.find(p.id, writer)).items).toEqual(p.items)
  await expect(store.find(p.id, { ...writer, id: "anonymous" })).rejects.toThrow()
  const saved = await store.save(p, writer)
  expect(saved.retry).toBe(false)
  expect((await store.save(p, writer)).retry).toBe(true)
  const race = await Promise.allSettled(
    ["14:00", "12:00"].map((t) => store.save(build(saved.state, t, t), writer)),
  )
  expect(race.filter((x) => x.status === "fulfilled")).toHaveLength(1)
  expect(race.filter((x) => x.status === "rejected")).toHaveLength(1)
  const s = await store.get()
  expect(s.log).toHaveLength(2)
  expect(s.cells["A.time"].current?.entry.value).toBe(s.cells["B.time"].current?.entry.value)
  expect((await new Ledger({ ...course, space: course.space + "-2" }, tx).get()).log).toEqual([])
})
it("T10 · fail after insertion, roll back and do not offer a pin", async () => {
  const before = await store.get()
  const broken = new Ledger(course, (fn) =>
    tx((sql) =>
      fn({
        query: async (q, p) => {
          if (q.startsWith("UPDATE canon_events")) throw new Error("injected failure")
          return sql.query(q, p)
        },
      }),
    ),
  )
  let pin: string | undefined
  await expect(
    broken.save(build(before, "fail", "16:30"), writer).then(({ state }) => {
      pin = summary(state, new Date().toISOString())
    }),
  ).rejects.toThrow(/injected/)
  expect(pin).toBeUndefined()
  expect(await store.get()).toEqual(before)
})
it("removes the original post and preview without changing the decision chain", async () => {
  await store.removeSource("first")
  const s = await store.get()
  expect(s.log[0].source).toMatchObject({ text: "", kind: "removed", author: null })
  expect(s.issues).toEqual([])
  await expect(store.find("first", writer)).rejects.toThrow()
})
