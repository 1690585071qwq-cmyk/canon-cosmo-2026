import { readFileSync, writeFileSync, renameSync, unlinkSync, existsSync } from "node:fs"
import { config } from "./env"
import { discordRequest } from "../src/discord/config"
import { installation, roleMap, mergeSettings, type LabRole } from "./lab"

const guild = config.course.space,
  channel = config.course.channel
const save = process.argv.includes("--save")
if (![guild, channel].every((id) => /^\d{15,21}$/.test(id)) || !process.env.DISCORD_BOT_TOKEN) {
  console.log(
    "Waiting for DISCORD_GUILD_ID, DISCORD_CHANNEL_ID and DISCORD_BOT_TOKEN in .env.local. No network request made.",
  )
  process.exitCode = 2
} else {
  const app = await discordRequest<{ id: string; verify_key: string }>("oauth2/applications/@me")
  if (
    (config.app && config.app !== app.id) ||
    (process.env.DISCORD_PUBLIC_KEY && process.env.DISCORD_PUBLIC_KEY !== app.verify_key)
  )
    throw Error("The app does not match the configured application or verification key.")
  const path = "guilds/" + guild
  const server = await discordRequest<{ name: string }>(path).catch((err) => {
    if (/status (403|404)$/.test(err.message))
      console.log(
        "Install the dedicated test app only in Canon Lab, then retry:\n" + installation(app.id, guild),
      )
    throw err
  })
  if (server.name !== "Canon Lab") throw Error("This helper is reserved for Canon Lab.")
  const room = await discordRequest<{ id: string; guild_id: string; name: string; type: number }>(
    "channels/" + channel,
  )
  if (room.id !== channel || room.guild_id !== guild || room.type !== 0 || room.name !== "cs101-midterm")
    throw Error("Expected the Canon Lab #cs101-midterm text channel.")
  const values = {
    DISCORD_APPLICATION_ID: app.id,
    DISCORD_PUBLIC_KEY: app.verify_key,
    ...roleMap(await discordRequest<LabRole[]>(path + "/roles"), guild),
  }
  if (save) {
    const file = ".env.local",
      before = readFileSync(file, "utf8")
    const text = mergeSettings(before, values)
    if (text !== before) {
      const temp = file + "." + crypto.randomUUID()
      try {
        writeFileSync(temp, text, { flag: "wx", mode: 0o600 })
        if (readFileSync(file, "utf8") !== before)
          throw Error("Local configuration changed. Please retry.")
        renameSync(temp, file)
      } finally {
        if (existsSync(temp)) unlinkSync(temp)
      }
    }
  }
  console.log(
    "Verified application, Canon Lab, channel and three roles. " +
      (save ? "Local IDs and verification key saved." : "Pass --save to fill empty settings.") +
      " No server changes or assignments made.",
  )
}
