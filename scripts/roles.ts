import { config, verifyInstall } from "./env"
import { discordRequest } from "../src/discord/config"
await verifyInstall()
const base = "guilds/" + config.course.space
const guild = await discordRequest<{ name: string }>(base)
if (guild.name !== "Canon Lab") throw Error("This helper is reserved for Canon Lab.")
const path = base + "/roles"
const roles =
  await discordRequest<{ name: string; id: string; permissions: string; managed: boolean }[]>(path)
for (const [name, env] of [
  ["Canon Lead", "LEAD"],
  ["Canon Teacher", "TEACHER"],
  ["Canon TA", "TA"],
]) {
  const matches = roles.filter((r) => r.name === name)
  if (matches.length > 1 || matches.some((r) => r.managed || r.permissions !== "0"))
    throw Error("Review existing role " + name)
  const role =
    matches[0] ??
    (await discordRequest<{ id: string }>(path, "POST", { name, permissions: "0", mentionable: false }))
  console.log("DISCORD_" + env + "_ROLE=" + role.id)
}
console.log("No members assigned. Remove Manage Roles from the bot after setup.")
