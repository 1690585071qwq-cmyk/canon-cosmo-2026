import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { createServer } from "node:net"
import { generateKeyPairSync, sign, randomUUID } from "node:crypto"
import assert from "node:assert/strict"
import { setTimeout as delay } from "node:timers/promises"
import { M1, M2, M3, M5, M6 } from "../src/demo/scenario"
import { courseId } from "../src/core/model"
import { settings } from "../src/discord/config"
import { database, transaction, Ledger } from "../src/store/postgres"
import type { Input, Message, Member, Reply } from "../src/discord/http"

if (existsSync(".env.local")) process.loadEnvFile(".env.local")
if (!existsSync(".next/BUILD_ID")) throw Error("Build with npm run build first.")
const db = process.env.DATABASE_URL
if (!db || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(db).hostname) || new URL(db).search)
  throw Error("Use a dedicated localhost PostgreSQL database, no query overrides, with npm run db:init.")
const keys = generateKeyPairSync("ed25519")
const key = Buffer.from(keys.publicKey.export({ format: "jwk" }).x!, "base64url").toString("hex")
const guild = "00" + BigInt("0x" + randomUUID().replaceAll("-", "").slice(0, 16)).toString(),
  channel = "42",
  app = "123"
const member = (id: string): Member => ({
  user: { id },
  roles: id === "1" ? ["20"] : id === "3" ? ["30"] : [],
})
function post(id: string, body: string, author = "1"): Message {
  return {
    id,
    content: body,
    author: { id: author },
    timestamp: new Date().toISOString(),
    channel_id: channel,
  }
}
const origin = post("101", M1.text)
const forwarded: Message = {
  ...post("104", "", "2"),
  message_reference: { type: 1, channel_id: channel, guild_id: guild, message_id: origin.id },
  message_snapshots: [{ message: { content: origin.content, timestamp: origin.timestamp } }],
}
const posts = [
  origin,
  post("102", M2.text, "3"),
  post("103", M3.text),
  forwarded,
  post("105", M5.text, "999"),
  post("106", M6.text),
  post("107", "Section B: the exam starts at 15:45 and ends at 17:45."),
  post("108", "B 班 15:20 开始安检，考试时间不变。"),
]
const env: NodeJS.ProcessEnv = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  TEMP: process.env.TEMP,
  TMP: process.env.TMP,
  HOME: process.env.HOME,
  NEXT_TELEMETRY_DISABLED: "1",
  NODE_ENV: "production",
  DATABASE_URL: db,
  DISCORD_APPLICATION_ID: app,
  DISCORD_GUILD_ID: guild,
  DISCORD_CHANNEL_ID: channel,
  DISCORD_PUBLIC_KEY: key,
  DISCORD_BOT_TOKEN: "local-synthetic-only",
  DISCORD_TEACHER_ROLE: "20",
  DISCORD_TA_ROLE: "30",
  DISCORD_LEAD_ROLE: "40",
  CANON_WRITES: "on",
  CANON_FIXTURES: JSON.stringify(Object.fromEntries(posts.map((m) => [m.id, m]))),
}
const course = settings(env).course
const port = await new Promise<number>((resolve, reject) => {
  const s = createServer().once("error", reject)
  s.listen(0, "127.0.0.1", () => {
    const addr = s.address()
    if (!addr || typeof addr === "string") throw Error("No test port")
    s.close(() => resolve(addr.port))
  })
})
const base = "http://127.0.0.1:" + port
const child = spawn(
  process.execPath,
  [
    "--require",
    "./tests/fixtures/discord-loopback.cjs",
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  { env, windowsHide: true, stdio: ["ignore", "ignore", "pipe", "ipc"] },
)
child.stderr?.on("data", (b) => {
  if (/Failed to edit private/.test(b.toString())) console.error("Local webhook fixture failed.")
})
const results = new Map<
  string,
  { reply: Reply & { allowed_mentions?: { parse: unknown[] } }; at: number }
>()
child.on("message", (m: { fixture?: boolean; path: string; reply: Reply }) => {
  if (m.fixture) results.set(m.path, { reply: m.reply, at: performance.now() })
})
let seq = 0
const metrics: { case: string; ackMs: number; editMs: number | null; type: number }[] = []
function make(type: number, user: string, data: Input["data"]): Input {
  const id = String(++seq)
  return {
    id,
    token: "test-" + id,
    type,
    application_id: app,
    guild_id: guild,
    channel_id: channel,
    member: member(user),
    data,
  }
}
function invoke(m: Message, name = "Check with Canon", who = "2") {
  return make(2, who, { type: 3, name, target_id: m.id, resolved: { messages: { [m.id]: m } } })
}
async function postSigned(i: Partial<Input>, extra = "") {
  const text = JSON.stringify(i, null, 2)
  const ts = String(Math.floor(Date.now() / 1000))
  const sig = sign(null, Buffer.from(ts + text), keys.privateKey).toString("hex")
  return fetch(base + "/api/discord", {
    method: "POST",
    body: text + extra,
    headers: {
      "x-signature-ed25519": sig,
      "x-signature-timestamp": ts,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(6000),
  })
}
async function request(label: string, i: Input, expected = 5) {
  const start = performance.now()
  const response = await postSigned(i)
  assert.equal(response.status, 200)
  const ack = await response.json()
  const ackMs = Math.round(performance.now() - start)
  assert.equal(ack.type, expected)
  assert.ok(ackMs < 3000, "Initial response exceeded the Discord deadline")
  const metric = { case: label, ackMs, editMs: null as number | null, type: expected }
  metrics.push(metric)
  if (expected === 9) return { content: ack.data.custom_id } as Reply
  assert.equal(ack.data.flags, 64)
  const path = "/api/v10/webhooks/" + app + "/" + i.token + "/messages/@original"
  for (let n = 0; n < 800 && !results.has(path); n++) await delay(10)
  const result = results.get(path)
  assert.ok(result, "Missing local PATCH on @original")
  assert.deepEqual(result.reply.allowed_mentions, { parse: [] })
  metric.editMs = Math.round(result.at - start)
  return result.reply
}
async function publish(m: Message, fields: Record<string, string>) {
  const uid = m.author.id
  const modal = await request("modal " + m.id, invoke(m, "Preview update", uid), 9)
  const draft = await request(
    "preview " + m.id,
    make(5, uid, {
      custom_id: modal.content,
      components: Object.entries(fields).map(([custom_id, value]) => ({
        component: { custom_id, value },
      })),
    }),
  )
  assert.match(draft.content, /Review publish/)
  if (fields.time?.startsWith("START ")) assert.match(draft.content, /Manual exam start/)
  const button = (draft.components![0] as { components: { custom_id: string }[] }).components[0]
    .custom_id
  const saved = await request("confirm " + m.id, make(3, uid, { custom_id: button }))
  assert.match(saved.content, /Saved/)
  return saved.content
}
try {
  for (let n = 0; n < 100; n++) {
    if (child.exitCode !== null) throw Error("Next did not start")
    if (
      await fetch(base + "/", { signal: AbortSignal.timeout(1000) })
        .then((r) => r.ok)
        .catch(() => false)
    )
      break
    await delay(100)
  }
  const first = await request("first interaction", invoke(origin))
  assert.match(first.content, /Section A/)
  assert.match(first.content, /Section B/)
  assert.equal((await postSigned({ type: 1 }, " ")).status, 401)
  assert.deepEqual(await (await postSigned({ type: 1 })).json(), { type: 1 })
  await publish(origin, { section: "AB", time: "14:00", room: "Hall A", bring: "one A4 sheet" })
  const labPin = await publish(posts[1], { section: "AB", room: "B204" })
  await publish(posts[2], { section: "B", time: "16:00" })
  for (let n = 1; n <= 3; n++) {
    const checked = await request("warm " + n, invoke(forwarded))
    assert.match(checked.content, /14:00[\s\S]*B204[\s\S]*16:00/)
    assert.match(checked.content, /Changed/)
  }
  const oldPin = post("107", labPin.slice(labPin.indexOf("CS101")), "2")
  const early = await request("saved pin before return", invoke(oldPin))
  assert.match(early.content, /5 \/ 6[\s\S]*B · Time · Value changed/)
  const slow = await request("slow lookup", invoke(posts[4]))
  assert.match(slow.content, /Unverified source/)
  assert.ok(metrics.at(-1)!.editMs! >= 3200)
  await publish(posts[5], { section: "B", time: "14:00" })
  const restored = await request("restored", invoke(forwarded))
  assert.match(restored.content, /Reconfirmed later/)
  assert.match(restored.content, /\/106\)/)
  const after = await request("saved pin after return", invoke(oldPin))
  assert.match(after.content, /6 \/ 6[\s\S]*New source[\s\S]*Ref 1[\s\S]*Ref 4/)
  const changed = await request(
    "edited pin rejected",
    invoke({ ...oldPin, content: oldPin.content.replace("B204", "C429") }),
  )
  assert.match(changed.content, /Cannot match/)
  const ledger = new Ledger(course)
  assert.equal((await ledger.get()).log.length, 4)
  await publish(posts[6], { section: "B", time: "15:45" })
  const automatic = (await ledger.get()).cells["B.time"].current!
  assert.equal(automatic.entry.value, "15:45")
  assert.equal(automatic.entry.manual, false)
  const incidental = await request("unchanged time", invoke(posts[7]))
  assert.doesNotMatch(incidental.content, /Unconfirmed update/)
  const verifiedPin = await publish(posts[7], { section: "B", time: "START 15:55" })
  const verified = await ledger.get()
  assert.equal(verified.log.length, 6)
  assert.equal(verified.cells["B.time"].current?.entry.value, "15:55")
  assert.equal(verified.cells["B.time"].current?.entry.manual, true)
  assert.equal(verified.cells["B.time"].current?.record.source.text, posts[7].content)
  assert.equal(verified.cells["A.time"].current?.entry.value, "14:00")
  assert.match(verifiedPin, /15:55/)
  const refreshed = await request("manual start after reload", invoke(forwarded))
  assert.match(refreshed.content, /15:55/)
  assert.match(refreshed.content, /manual/i)
  console.log(
    JSON.stringify(
      {
        environment:
          "Local Next production server, localhost PostgreSQL, generated signature, simulated Discord REST",
        ping: 1,
        tampered: 401,
        flags: 64,
        delayMs: 3200,
        decisions: 6,
        metrics,
      },
      null,
      2,
    ),
  )
} finally {
  child.kill()
  const key = courseId(course)
  await transaction(async (db) => {
    for (const table of ["canon_previews", "canon_entries", "canon_events"])
      await db.query("DELETE FROM " + table + " WHERE course_key=$1", [key])
  }).finally(() => database().end())
}
