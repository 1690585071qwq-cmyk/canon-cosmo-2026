import { existsSync } from "node:fs"
import { settings, discordRequest } from "../src/discord/config"
if (existsSync(".env.local")) process.loadEnvFile(".env.local")
export const config = settings()
export async function verifyInstall() {
  if (
    ![config.app, config.course.channel, config.course.space].every((s) => /^\d{15,21}$/.test(s)) ||
    !process.env.DISCORD_BOT_TOKEN
  )
    throw Error("Configure .env.local with application, server, channel IDs and the bot token first.")
  const app = await discordRequest<{ id: string }>("oauth2/applications/@me")
  if (app.id !== config.app) throw Error("Application mismatch.")
  const channel = await discordRequest<{ id: string; guild_id: string }>(
    "channels/" + config.course.channel,
  )
  if (channel.guild_id !== config.course.space || channel.id !== config.course.channel)
    throw Error("Channel mismatch.")
}
