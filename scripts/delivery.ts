import type { Settings } from "../src/discord/config"
import { identify } from "../src/discord/config"
import { commands } from "../src/discord/commands"
import {
  hidden,
  unavailable,
  patchOriginal,
  type Handler,
  type Input,
  type Reply,
} from "../src/discord/http"

type Callback = {
  interaction?: { id?: string; response_message_ephemeral?: boolean }
  resource?: { message?: { flags?: number } }
}
type MessageResponse = { id?: string; flags?: number; content?: string }

// A narrow API-level check, not proof of what another person's client shows.
// Only the selected lab post and our own just-delivered private reply are addressed.
export async function channelVisibility(channel: string, target?: string, response?: string) {
  if (
    !process.env.DISCORD_BOT_TOKEN ||
    ![channel, target, response].every((x) => x && /^\d{15,21}$/.test(x)) ||
    target === response
  )
    return "inconclusive"
  const get = async (id: string) => {
    const r = await fetch("https://discord.com/api/v10/channels/" + channel + "/messages/" + id, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
      headers: { Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN },
    })
    const body = (await r.json()) as { channel_id?: string; id?: string; code?: number }
    if (r.status === 200 && body.channel_id === channel && body.id === id) return "readable"
    if (r.status === 404 && body.code === 10008) return "unknown-message"
    return "inconclusive"
  }
  try {
    if ((await get(target!)) !== "readable") return "inconclusive"
    const result = await get(response!)
    return result === "unknown-message"
      ? "source-readable-reply-not-found"
      : result === "readable"
        ? "reply-visible"
        : "inconclusive"
  } catch {
    return "inconclusive"
  }
}

function ephemeral(flags: unknown) {
  return typeof flags === "number" && Number.isInteger(flags) ? (flags & 64) === 64 : null
}
async function acknowledge(i: Input, payload: unknown) {
  const response = await fetch(
    "https://discord.com/api/v10/interactions/" +
      encodeURIComponent(i.id) +
      "/" +
      encodeURIComponent(i.token) +
      "/callback?with_response=true",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2750),
      redirect: "error",
    },
  )
  if (!response.ok) throw Error("Callback failed")
  const body = (await response.json()) as Callback
  if (body.interaction?.id !== i.id) throw Error("Callback mismatch")
  const flag = ephemeral(body.resource?.message?.flags)
  if (body.interaction?.response_message_ephemeral === false || flag === false) return false
  return body.interaction?.response_message_ephemeral === true || flag
}

async function confirmPrivate(i: Input) {
  const response = await fetch(
    "https://discord.com/api/v10/webhooks/" +
      encodeURIComponent(i.application_id) +
      "/" +
      encodeURIComponent(i.token) +
      "/messages/@original",
    { redirect: "error", signal: AbortSignal.timeout(4500) },
  )
  if (!response.ok) return false
  return ephemeral(((await response.json()) as MessageResponse).flags) === true
}

// Log only finite categories. A command name, component id or reply can contain private input.
function operation(i: Input) {
  if (i.type === 2)
    return ["check", "publish", "flag", "resolve"][commands.indexOf(i.data?.name ?? "")] ?? "other"
  const [step, action] = i.data?.custom_id?.split(":") ?? []
  if (i.type === 3 && step === "pin" && action === "current") return "pin-text"
  if (i.type === 3 && step === "see" && (action === "A" || action === "B")) return "section-" + action
  if (
    ["publish", "flag", "resolve"].includes(action) &&
    ((i.type === 3 && step === "save") || (i.type === 5 && step === "edit"))
  )
    return step + "-" + action
  return "other"
}
function category(reply: Reply) {
  const text = reply.content
  if (text === unavailable) return "unavailable"
  if (text.startsWith("Current pin text") || text.startsWith("Decisions changed.")) return "pin-text"
  if (text.startsWith("**Saved pin ·")) return "pin"
  if (text.startsWith("**Review ")) return "preview"
  if (text.startsWith("Saved. Review")) return "saved"
  if (text.startsWith("Already saved.")) return "retry"
  if (text.includes("Private · check only.")) return "both-sections"
  if (text.startsWith("**CS101 midterm ·")) return "section"
  return "notice"
}

export async function deliver(
  i: Input,
  c: Settings,
  app: Handler,
  delayReadMs = 0,
  checkChannel = false,
) {
  const start = performance.now()
  const elapsed = () => Math.round(performance.now() - start)
  const local =
    !!i.member?.user?.id &&
    i.application_id === c.app &&
    i.guild_id === c.course.space &&
    i.channel_id === c.course.channel &&
    [2, 3, 5].includes(i.type)
  const op = local ? operation(i) : "denied"
  const role = local ? identify(c, i.member!).role : "none"
  const delay = op === "check" && !c.writes && delayReadMs === 3500 ? 3500 : 0
  let ackMs: number | null = null,
    ackPrivate: boolean | null = null,
    finalPrivate: boolean | null = null,
    match: boolean | null = null,
    result = "none",
    stage = "callback"
  const report = (outcome: string) => ({
    operation: op,
    role,
    delayMs: delay,
    ackMs,
    totalMs: elapsed(),
    ackPrivate,
    finalPrivate,
    match,
    result,
    outcome,
  })
  try {
    if (!local) {
      ackPrivate = await acknowledge(i, {
        type: 4,
        data: { ...hidden, content: "Use the configured course channel." },
      })
      ackMs = elapsed()
      return report("out-of-scope")
    }
    const modal = app.modal?.(i)
    if (modal) {
      await acknowledge(i, { type: 9, data: modal })
      ackMs = elapsed()
      return report("modal")
    }
    ackPrivate = await acknowledge(i, { type: 5, data: { flags: 64 } })
    ackMs = elapsed()
    stage = "privacy"
    // Discord may omit the optional acknowledgement field. Check the original before sending any details.
    if (ackPrivate === null) ackPrivate = await confirmPrivate(i)
    if (!ackPrivate) return report("privacy-unconfirmed")
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
    stage = "handler"
    const reply = await app.handle(i).catch(() => ({ content: unavailable }))
    result = category(reply)
    stage = "edit"
    const response = await patchOriginal(i, reply)
    const body = (await response.json()) as MessageResponse
    finalPrivate = ephemeral(body.flags)
    match = body.content === reply.content
    if (!finalPrivate) return report("privacy-unconfirmed")
    if (!match) return report("content-mismatch")
    const receipt = report(reply.content === unavailable ? "unavailable" : "delivered")
    if (checkChannel && op === "check" && receipt.outcome === "delivered") {
      const channelTest = await channelVisibility(c.course.channel, i.data?.target_id, body.id)
      return { ...receipt, channelTest }
    }
    return receipt
  } catch {
    return report(stage + "-failed")
  }
}
