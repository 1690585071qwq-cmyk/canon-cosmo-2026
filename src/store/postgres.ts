import { Pool } from "pg"
import {
  courseId,
  type Course,
  type State,
  type Actor,
  type Proposal,
  type RecordEvent,
} from "../core/model"
import { commit, RuleError, stale } from "../core/write"
import { replay, snapshot } from "../core/replay"

export const schema = `
CREATE TABLE IF NOT EXISTS canon_events(
 course_key text PRIMARY KEY,
 materialized jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE IF NOT EXISTS canon_entries(
 course_key text NOT NULL REFERENCES canon_events,
 operation text NOT NULL,
 record jsonb NOT NULL,
 sequence bigint GENERATED ALWAYS AS IDENTITY,
 PRIMARY KEY(course_key,operation)
);
CREATE TABLE IF NOT EXISTS canon_previews(
 course_key text NOT NULL,
 operation text NOT NULL,
 body jsonb NOT NULL,
 expires timestamptz NOT NULL,
 PRIMARY KEY(course_key,operation)
);
CREATE INDEX IF NOT EXISTS canon_expiry ON canon_previews(expires);
`
export type Row = { record?: RecordEvent; body?: Proposal; materialized?: unknown }
export type SQL = { query: (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }> }
export type Tx = <T>(fn: (sql: SQL) => Promise<T>) => Promise<T>
let pool: Pool | undefined
export function database() {
  if (!process.env.DATABASE_URL) throw new Error("No course database")
  return (pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 4000,
    idleTimeoutMillis: 10000,
    statement_timeout: 6000,
  }))
}
export const transaction: Tx = async (fn) => {
  const client = await database().connect()
  try {
    await client.query("BEGIN")
    const result = await fn(client)
    await client.query("COMMIT")
    return result
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    throw err
  } finally {
    client.release()
  }
}
export class Ledger {
  readonly key: string
  constructor(
    readonly course: Course,
    private tx: Tx = transaction,
  ) {
    this.key = courseId(course)
  }
  private async read(db: SQL) {
    const result = await db.query(
      "SELECT record FROM canon_entries WHERE course_key=$1 ORDER BY sequence",
      [this.key],
    )
    return replay(
      this.course,
      result.rows.map((row) => row.record!),
    )
  }
  get() {
    return this.tx((db) => this.read(db))
  }
  async draft(proposal: Proposal) {
    if (proposal.courseId !== this.key) throw new RuleError("Wrong event.")
    return this.tx(async (db) => {
      await db.query("DELETE FROM canon_previews WHERE expires<=now()")
      await db.query(
        "INSERT INTO canon_previews(course_key,operation,body,expires) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [
          this.key,
          proposal.id,
          JSON.stringify(proposal),
          new Date(Date.parse(proposal.created) + 600000).toISOString(),
        ],
      )
    })
  }
  async find(id: string, actor: Actor) {
    return this.tx(async (db) => {
      const { rows } = await db.query(
        "SELECT body FROM canon_previews WHERE course_key=$1 AND operation=$2 AND expires>now()",
        [this.key, id],
      )
      if (!rows[0]?.body || rows[0].body.actorId !== actor.id || actor.courseId !== this.key)
        throw new RuleError(stale)
      return rows[0].body
    })
  }
  private async lock(db: SQL) {
    await db.query("INSERT INTO canon_events(course_key) VALUES ($1) ON CONFLICT DO NOTHING", [this.key])
    await db.query("SELECT materialized FROM canon_events WHERE course_key=$1 FOR UPDATE", [this.key])
  }
  private async materialize(db: SQL, state: State) {
    await db.query("UPDATE canon_events SET materialized=$1 WHERE course_key=$2", [
      JSON.stringify(snapshot(state)),
      this.key,
    ])
  }
  async save(p: Proposal, actor: Actor, clock: () => string = () => new Date().toISOString()) {
    return this.tx(async (db) => {
      await this.lock(db)
      const state = await this.read(db)
      const next = commit(state, p, actor, clock())
      if (state === next) return { state, retry: true }
      if (next.issues.length) throw new RuleError("Evidence incomplete. Refresh before saving.")
      await db.query("INSERT INTO canon_entries(course_key,operation,record) VALUES ($1,$2,$3)", [
        this.key,
        p.id,
        JSON.stringify(next.log.at(-1)),
      ])
      await this.materialize(db, next)
      return { state: next, retry: false }
    })
  }
  async removeSource(post: string) {
    return this.tx(async (db) => {
      await this.lock(db)
      const { log } = await this.read(db)
      for (const r of log)
        if (r.source.id === post) {
          r.source = {
            ...r.source,
            text: "",
            kind: "removed",
            author: null,
            url: undefined,
            reference: undefined,
            audience: [],
          }
          r.reason = ""
          r.actor = { ...r.actor, id: "removed" }
          await db.query("UPDATE canon_entries SET record=$1 WHERE course_key=$2 AND operation=$3", [
            JSON.stringify(r),
            this.key,
            r.id,
          ])
        }
      await db.query("DELETE FROM canon_previews WHERE course_key=$1 AND body->'source'->>'id'=$2", [
        this.key,
        post,
      ])
      await this.materialize(db, replay(this.course, log))
    })
  }
}
