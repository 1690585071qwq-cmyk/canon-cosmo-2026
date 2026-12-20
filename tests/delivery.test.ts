import { afterEach, it, expect, vi } from "vitest"
import { deliver, channelVisibility } from "../scripts/delivery"
import { exam } from "../src/demo/scenario"
import type { Handler, Input } from "../src/discord/http"
import type { Settings } from "../src/discord/config"
const cfg: Settings = { app: "app", course: exam, writes: false, roles: {} }
const input: Input = {
  id: "interaction-secret",
  application_id: "app",
  guild_id: exam.space,
  channel_id: exam.channel,
  type: 2,
  token: "token-secret",
  member: { user: { id: "person-secret" }, roles: [] },
  data: { name: "Check with Canon" },
}
const content = "Private · check only. text-secret"
function setup() {
  const request = vi.fn<typeof fetch>()
  vi.stubGlobal("fetch", request)
  const handle = vi.fn(async () => ({ content }))
  const app: Handler = { handle }
  const ack = (value?: boolean) =>
    Response.json({ interaction: { id: input.id, response_message_ephemeral: value } })
  const edit = () => Response.json({ content, flags: 64 })
  return { request, app, handle, ack, edit }
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})
it("requires a readable control before counting a missing private reply and treats errors as inconclusive", async () => {
  const { request } = setup()
  vi.stubEnv("DISCORD_BOT_TOKEN", "synthetic")
  const channel = "1000000000000001",
    target = "1000000000000002",
    reply = "1000000000000003"
  const ok = (id: string) => Response.json({ id, channel_id: channel })
  const unknown = () => Response.json({ code: 10008 }, { status: 404 })
  expect(await channelVisibility(channel, target, target)).toBe("inconclusive")
  expect(request).not.toHaveBeenCalled()
  request.mockResolvedValueOnce(unknown())
  expect(await channelVisibility(channel, target, reply)).toBe("inconclusive")
  expect(request).toHaveBeenCalledOnce()
  for (const [body, outcome] of [
    [unknown(), "source-readable-reply-not-found"],
    [ok(reply), "reply-visible"],
    [Response.json({ code: 50001 }, { status: 403 }), "inconclusive"],
    [Response.json({ code: 10003 }, { status: 404 }), "inconclusive"],
  ] as const) {
    request.mockResolvedValueOnce(ok(target)).mockResolvedValueOnce(body)
    expect(await channelVisibility(channel, target, reply)).toBe(outcome)
  }
})
it("accepts a private acknowledgement before reading, verifies the delivered reply, logs no identifiers", async () => {
  const { app, handle, request, ack, edit } = setup()
  request
    .mockImplementationOnce(async (_url, opts) => {
      expect(handle).not.toHaveBeenCalled()
      expect(JSON.parse(String(opts!.body))).toEqual({ type: 5, data: { flags: 64 } })
      return ack(true)
    })
    .mockImplementationOnce(async (_url, opts) => {
      expect(opts?.method).toBe("PATCH")
      expect(JSON.parse(String(opts!.body))).toEqual({ content, allowed_mentions: { parse: [] } })
      return edit()
    })
  const r = await deliver(input, cfg, app)
  expect(r).toMatchObject({
    role: "Student",
    operation: "check",
    ackPrivate: true,
    finalPrivate: true,
    match: true,
    result: "both-sections",
    outcome: "delivered",
  })
  expect(JSON.stringify(r)).not.toMatch(/secret|https|[0-9]{15,}/)
  expect(handle).toHaveBeenCalledOnce()
})
it("verifies the original when the optional callback privacy field is absent", async () => {
  const { request, ack, app, edit } = setup()
  request
    .mockResolvedValueOnce(ack())
    .mockResolvedValueOnce(Response.json({ flags: 192 }))
    .mockResolvedValueOnce(edit())
  expect((await deliver(input, cfg, app)).outcome).toBe("delivered")
  expect(request.mock.calls[1][0]).toContain("/messages/@original")
  expect(request).toHaveBeenCalledTimes(3)
})
it("blocks all course actions on a missing, public, conflicting or mismatched callback", async () => {
  for (const mode of ["absent", "public", "conflict", "mismatch", "timeout"]) {
    const { request, ack, app, handle } = setup()
    if (mode === "absent")
      request.mockResolvedValueOnce(ack()).mockResolvedValueOnce(new Response(null, { status: 404 }))
    if (mode === "public") request.mockResolvedValueOnce(ack(false))
    if (mode === "conflict")
      request.mockResolvedValueOnce(
        Response.json({
          interaction: { id: input.id, response_message_ephemeral: true },
          resource: { message: { flags: 0 } },
        }),
      )
    if (mode === "mismatch")
      request.mockResolvedValueOnce(
        Response.json({ interaction: { id: "alien", response_message_ephemeral: true } }),
      )
    if (mode === "timeout") request.mockRejectedValueOnce(Error("token-secret"))
    const r = await deliver(input, cfg, app)
    expect(handle).not.toHaveBeenCalled()
    expect(r.outcome).toMatch(/failed|unconfirmed/)
    expect(JSON.stringify(r)).not.toContain("secret")
  }
})
it("distinguishes a successful handler from a lost edit, different result or absent privacy flag", async () => {
  for (const [body, outcome] of [
    [null, "edit-failed"],
    [{ flags: 0, content }, "privacy-unconfirmed"],
    [{ flags: 64, content: "other" }, "content-mismatch"],
  ] as const) {
    const { request, ack, app } = setup()
    request
      .mockResolvedValueOnce(ack(true))
      .mockResolvedValueOnce(body ? Response.json(body) : new Response(null, { status: 500 }))
    expect(await deliver(input, cfg, app)).toMatchObject({ outcome, result: "both-sections" })
  }
})
it("acknowledges a slow read first and waits only for a designated read-only lab check", async () => {
  vi.useFakeTimers()
  const { request, ack, app, handle, edit } = setup()
  request.mockResolvedValueOnce(ack(true)).mockResolvedValueOnce(edit())
  const result = deliver(input, cfg, app, 3500)
  await vi.advanceTimersByTimeAsync(3400)
  expect(handle).not.toHaveBeenCalled()
  expect(request).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(100)
  const report = await result
  expect(report.ackMs).toBeLessThan(3000)
  expect(report.totalMs).toBeGreaterThanOrEqual(3500)
  expect(report.outcome).toBe("delivered")
})
it("keeps modal and out-of-scope responses separate from course results", async () => {
  const { request, ack, handle, app } = setup()
  app.modal = () => ({ title: "Review", custom_id: "secret", components: [] })
  request.mockResolvedValueOnce(ack()).mockResolvedValueOnce(ack(true))
  expect((await deliver(input, cfg, app)).outcome).toBe("modal")
  expect((await deliver({ ...input, guild_id: "other" }, cfg, app)).outcome).toBe("out-of-scope")
  expect(handle).not.toHaveBeenCalled()
  expect(request.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).type)).toEqual([9, 4])
})
it("never reports the private service-failure message as a successful check", async () => {
  const { request, ack, app, handle } = setup()
  handle.mockRejectedValueOnce(Error("secret"))
  request
    .mockResolvedValueOnce(ack(true))
    .mockImplementationOnce(async (_, opts) =>
      Response.json({ ...JSON.parse(String(opts!.body)), flags: 64 }),
    )
  const r = await deliver({ ...input, data: { name: "secret" } }, cfg, app)
  expect(r).toMatchObject({ operation: "other", outcome: "unavailable", match: true })
  expect(JSON.stringify(r)).not.toContain("secret")
})
