import { createPublicKey, verify } from "node:crypto"

export type Member = { user: { id: string }; roles: string[]; permissions?: string }
export type Message = {
  id: string
  channel_id: string
  content: string
  timestamp: string
  edited_timestamp?: string | null
  author: { id: string; bot?: boolean }
  attachments?: unknown[]
  message_reference?: { type?: number; message_id?: string; channel_id?: string; guild_id?: string }
  message_snapshots?: { message: Pick<Message, "content" | "timestamp" | "edited_timestamp"> }[]
}
export type Input = {
  id: string
  application_id: string
  type: number
  token: string
  guild_id?: string
  channel_id?: string
  member?: Member
  data?: {
    name?: string
    type?: number
    target_id?: string
    resolved?: { messages?: Record<string, Message> }
    custom_id?: string
    components?: {
      component?: { custom_id: string; value: string }
      components?: { custom_id: string; value: string }[]
    }[]
  }
}
export type Reply = { content: string; components?: unknown[] }
export type Modal = { title: string; custom_id: string; components: unknown[] }
export interface Handler {
  modal?(input: Input): Modal | undefined
  handle(input: Input): Promise<Reply>
}
export const hidden = { flags: 64, allowed_mentions: { parse: [] } }
export const unavailable =
  "Canon cannot verify this request. No update is confirmed here. Check the selected post again."
export function authentic(body: Buffer, headers: Headers, hex: string, now = Date.now()) {
  const ts = headers.get("x-signature-timestamp") || "",
    sig = headers.get("x-signature-ed25519") || ""
  if (
    !/^\d{10}$/.test(ts) ||
    Math.abs(now - Number(ts) * 1000) > 300000 ||
    !/^[a-f\d]{128}$/i.test(sig) ||
    !/^[a-f\d]{64}$/i.test(hex)
  )
    return false
  try {
    const key = createPublicKey({
      key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(hex, "hex").toString("base64url") },
      format: "jwk",
    })
    return verify(null, Buffer.concat([Buffer.from(ts), body]), key, Buffer.from(sig, "hex"))
  } catch {
    return false
  }
}
export async function patchOriginal(i: Input, reply: Reply) {
  const url =
    "https://discord.com/api/v10/webhooks/" +
    i.application_id +
    "/" +
    encodeURIComponent(i.token) +
    "/messages/@original"
  const result = await fetch(url, {
    method: "PATCH",
    redirect: "error",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...reply, allowed_mentions: hidden.allowed_mentions }),
    signal: AbortSignal.timeout(6000),
  })
  if (!result.ok) throw new Error("Private edit failed")
  return result
}
export async function editOriginal(i: Input, reply: Reply) {
  const response = await patchOriginal(i, reply)
  await response.body?.cancel()
}
export interface Transport {
  app: string
  key: string
  guild: string
  channel: string
  handler: Handler
  schedule: (job: () => Promise<void>) => void
  edit?: typeof editOriginal
}
export async function receive(request: Request, t: Transport) {
  if (!t.key || !t.app) return new Response("Discord is disabled", { status: 503 })
  if (Number(request.headers.get("content-length")) > 262144) return new Response(null, { status: 413 })
  const raw = Buffer.from(await request.arrayBuffer())
  if (raw.length > 262144 || !authentic(raw, request.headers, t.key))
    return new Response("Invalid signature", { status: 401 })
  let i: Input
  try {
    i = JSON.parse(raw.toString("utf8"))
  } catch {
    return new Response(null, { status: 400 })
  }
  if (i?.type === 1) return Response.json({ type: 1 })
  const deny = () =>
    Response.json({
      type: 4,
      data: { ...hidden, content: "Use Canon in the configured course channel." },
    })
  if (
    !i ||
    !t.guild ||
    !t.channel ||
    i.application_id !== t.app ||
    i.guild_id !== t.guild ||
    i.channel_id !== t.channel ||
    !i.member?.user?.id ||
    !i.token ||
    ![2, 3, 5].includes(i.type)
  )
    return deny()
  const modal = t.handler.modal?.(i)
  if (modal) return Response.json({ type: 9, data: modal })
  t.schedule(async () => {
    let reply: Reply
    try {
      reply = await t.handler.handle(i)
    } catch {
      reply = { content: unavailable }
    }
    try {
      await (t.edit ?? editOriginal)(i, reply)
    } catch {
      console.warn("Failed to edit private Discord response")
    }
  })
  return Response.json({ type: 5, data: { flags: 64 } })
}
