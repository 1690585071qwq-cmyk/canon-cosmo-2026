import { Client, Events } from "discord.js"
import { config, verifyInstall } from "./env"
import { handler } from "../src/discord/commands"
import { editOriginal, hidden, unavailable, type Input } from "../src/discord/http"
await verifyInstall()
const app = handler(config)
const client = new Client({ intents: [] })
client.once(Events.ClientReady, () =>
  console.log("Canon gateway ready · writes " + (config.writes ? "enabled" : "disabled")),
)
async function respond(i: Input) {
  const t = performance.now()
  const reply = async (payload: unknown) => {
    const r = await fetch(
      "https://discord.com/api/v10/interactions/" +
        i.id +
        "/" +
        encodeURIComponent(i.token) +
        "/callback",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2750),
      },
    )
    if (!r.ok) throw Error("Callback failed")
  }
  if (
    i.guild_id !== config.course.space ||
    i.application_id !== config.app ||
    i.channel_id !== config.course.channel ||
    !i.member
  ) {
    await reply({ type: 4, data: { ...hidden, content: "Use the configured course channel." } })
    return
  }
  const modal = app.modal?.(i)
  if (modal) {
    await reply({ type: 9, data: modal })
    return
  }
  await reply({ type: 5, data: { flags: 64 } })
  const ack = Math.round(performance.now() - t)
  const result = await app.handle(i).catch(() => ({ content: unavailable }))
  await editOriginal(i, result)
  console.log("Private response · ack", ack, "ms · total", Math.round(performance.now() - t), "ms")
}
client.on(Events.Raw, (packet: { t: string; d: Input }) => {
  if (packet.t === "INTERACTION_CREATE")
    void respond(packet.d).catch(() =>
      console.warn("Interaction unavailable. Check installation and permissions."),
    )
})
client.on(Events.Error, () => console.warn("Gateway connection error"))
await client.login(process.env.DISCORD_BOT_TOKEN).catch(() => {
  client.destroy()
  throw Error("Discord login failed. Review local configuration.")
})
