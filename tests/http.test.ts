import { generateKeyPairSync, sign } from "node:crypto"
import { expect, it, vi } from "vitest"
import { receive, unavailable, type Transport } from "../src/discord/http"

const keys = generateKeyPairSync("ed25519")
const key = Buffer.from(keys.publicKey.export({ format: "jwk" }).x!, "base64url").toString("hex")
const sample = {
  type: 2,
  application_id: "app",
  guild_id: "g",
  channel_id: "c",
  token: "dummy",
  member: { user: { id: "u" }, roles: [] },
}
function request(body: unknown, extra = "", age = 0) {
  const text = JSON.stringify(body, null, 2)
  const ts = String(Math.floor(Date.now() / 1000) - age)
  const sig = sign(null, Buffer.from(ts + text), keys.privateKey).toString("hex")
  return new Request("https://example.test/api/discord", {
    method: "POST",
    body: text + extra,
    headers: { "x-signature-ed25519": sig, "x-signature-timestamp": ts },
  })
}
function fixture() {
  const jobs: (() => Promise<void>)[] = []
  const edit = vi.fn(async () => {})
  const handler = { handle: vi.fn(async () => ({ content: "ready" })) }
  const transport: Transport = {
    app: "app",
    key,
    guild: "g",
    channel: "c",
    schedule: (fn) => jobs.push(fn),
    handler,
    edit,
  }
  return { jobs, edit, handler, transport }
}
it("verifies the exact bytes before JSON parsing, rejects expired signatures, replies to PING", async () => {
  const { transport, jobs } = fixture()
  expect(await (await receive(request({ type: 1 }), transport)).json()).toEqual({ type: 1 })
  expect((await receive(request(sample, " "), transport)).status).toBe(401)
  expect((await receive(request(sample, "", 400), transport)).status).toBe(401)
  expect((await receive(request(sample), { ...transport, key: "" })).status).toBe(503)
  expect(jobs).toHaveLength(0)
})
it("defers privately before data access and edits only the original response", async () => {
  const { transport, handler, jobs, edit } = fixture()
  const initial = await receive(request(sample), transport)
  expect(await initial.json()).toEqual({ type: 5, data: { flags: 64 } })
  expect(handler.handle).not.toHaveBeenCalled()
  await jobs[0]()
  expect(edit).toHaveBeenCalledWith(sample, { content: "ready" })
})
it("handles a modal immediately and never processes an out-of-scope invocation", async () => {
  const { transport, jobs } = fixture()
  transport.handler.modal = () => ({ title: "Review", custom_id: "m", components: [] })
  expect((await (await receive(request(sample), transport)).json()).type).toBe(9)
  for (const patch of [
    { guild_id: "other" },
    { channel_id: "other" },
    { application_id: "other" },
    { member: null },
  ]) {
    const reply = await (await receive(request({ ...sample, ...patch }), transport)).json()
    expect(reply).toMatchObject({ type: 4, data: { flags: 64 } })
  }
  expect(jobs).toHaveLength(0)
})
it("keeps storage failures private and omits internal details", async () => {
  const { transport, handler, jobs, edit } = fixture()
  handler.handle.mockRejectedValueOnce(new Error("secret"))
  await receive(request(sample), transport)
  await jobs[0]()
  expect(edit).toHaveBeenCalledWith(sample, { content: unavailable })
})
