import { config, verifyInstall } from "./env"
import { discordRequest } from "../src/discord/config"
import { commands } from "../src/discord/commands"
import { verifyCommands } from "./lab"
await verifyInstall()
const base = "applications/" + config.app + "/guilds/" + config.course.space + "/commands"
for (const name of commands) {
  await discordRequest(base, "POST", { name, type: 3 })
  console.log("Registered", name)
}
verifyCommands(await discordRequest<{ name: string; type: number }[]>(base), commands)
console.log("Discord confirmed all four guild message commands.")
