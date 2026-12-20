import { Client, Events } from "discord.js"
import { config, verifyInstall } from "./env"
import { handler } from "../src/discord/commands"
import type { Input } from "../src/discord/http"
import { deliver } from "./delivery"
import { database, Ledger } from "../src/store/postgres"
import { discordRequest } from "../src/discord/config"

await verifyInstall("gateway")
const slow = process.argv.includes("--slow-check")
const verifyVisibility = process.argv.includes("--check-channel")
if (slow || verifyVisibility) {
  const guild = await discordRequest<{ name: string }>("guilds/" + config.course.space)
  if ((slow && config.writes) || guild.name !== "Canon Lab")
    throw Error("Use only Canon Lab for transport checks. Turn off writes before adding a delay.")
}
const store = new Ledger(config.course)
if ((await store.get()).issues.length)
  throw Error("Review this course's stored records before the lab run.")
const app = handler(config, undefined, store)
const client = new Client({ intents: [] })
client.once(Events.ClientReady, () =>
  console.log(
    "Canon gateway ready · writes " +
      (config.writes ? "enabled" : "disabled") +
      (slow ? " · slow checks" : ""),
  ),
)
let sequence = 0,
  lastCheck: number | undefined
client.on(Events.Raw, (packet: { t: string; d: Input }) => {
  if (packet.t !== "INTERACTION_CREATE") return
  const count = ++sequence
  const check =
    packet.d.type === 2 &&
    packet.d.data?.name === "Check with Canon" &&
    packet.d.channel_id === config.course.channel &&
    packet.d.guild_id === config.course.space
  const now = performance.now()
  const gapSeconds = check && lastCheck !== undefined ? Math.floor((now - lastCheck) / 1000) : null
  if (check) lastCheck = now
  void deliver(packet.d, config, app, slow ? 3500 : 0, verifyVisibility)
    .then((receipt) => {
      console.log(JSON.stringify({ count, gapSeconds, ...receipt }))
    })
    .catch(() => console.warn("Interaction unavailable. No delivery receipt."))
})
client.on(Events.Error, () => console.warn("Gateway connection error"))
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, async () => {
    await client.destroy()
    await database().end()
  })
await client.login(process.env.DISCORD_BOT_TOKEN).catch(() => {
  client.destroy()
  throw Error("Discord login failed. Review local configuration.")
})
