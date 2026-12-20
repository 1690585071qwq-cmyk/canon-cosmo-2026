import { existsSync } from "node:fs"
import { settings, discordRequest } from "../src/discord/config"
if (existsSync(".env.local")) process.loadEnvFile(".env.local")
export const config = settings()
export async function verifyInstall(transport?: "gateway") {
  if (
    ![config.app, config.course.channel, config.course.space].every((s) => /^\d{15,21}$/.test(s)) ||
    !process.env.DISCORD_BOT_TOKEN
  )
    throw Error("Configure .env.local with application, server, channel IDs and the bot token first.")
  const app = await discordRequest<{ id: string; interactions_endpoint_url?: string | null }>(
    "oauth2/applications/@me",
  )
  if (app.id !== config.app) throw Error("Application mismatch.")
  if (transport === "gateway" && app.interactions_endpoint_url)
    throw Error(
      "The configured app receives interactions over HTTP. Leave the endpoint unset for Gateway delivery.",
    )
  if (config.writes && transport === "gateway") {
    const roles = Object.values(config.roles)
    if (
      new Set(roles).size !== 3 ||
      roles.some((s) => !s || !/^\d{15,21}$/.test(s) || s === config.course.space)
    )
      throw Error("To enable writes, configure distinct, non-default role IDs.")
  }
  const channel = await discordRequest<{ id: string; guild_id: string }>(
    "channels/" + config.course.channel,
  )
  if (channel.guild_id !== config.course.space || channel.id !== config.course.channel)
    throw Error("Channel mismatch.")
}
