import { config, verifyInstall } from "./env"
import { discordRequest } from "../src/discord/config"
import { commands } from "../src/discord/commands"
await verifyInstall()
const base = "applications/" + config.app + "/guilds/" + config.course.space + "/commands"
for (const name of commands) {
  await discordRequest(base, "POST", { name, type: 3 })
  console.log("Registered", name)
}
