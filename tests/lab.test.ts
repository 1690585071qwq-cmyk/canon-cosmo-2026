import { it, expect } from "vitest"
import { roleMap, mergeSettings, installation, verifyCommands } from "../scripts/lab"
it("verifies registered message commands by type as well as name without touching other commands", () => {
  const commands = ["Check with Canon", "Preview update"]
  const good = commands.map((name) => ({ name, type: 3 }))
  expect(() => verifyCommands([...good, { type: 1, name: "other" }], commands)).not.toThrow()
  for (const bad of [[good[0]], [...good, good[0]], [good[0], { ...good[1], type: 1 }]]) {
    expect(() => verifyCommands(bad, commands)).toThrow()
  }
})
const guild = "10000000000000001"
const roles = ["@everyone", "Canon Lead", "Canon Teacher", "Canon TA"].map((name, i) => ({
  id: String(BigInt(guild) + BigInt(i)),
  name,
  permissions: i === 0 ? "66560" : i === 1 ? "1024" : "0",
  managed: false,
}))
it("lab setup only accepts distinct, unmanaged display roles without extra permissions", () => {
  expect(Object.keys(roleMap(roles, guild))).toHaveLength(3)
  for (const list of [
    roles.slice(1),
    roles.slice(0, 3),
    [...roles, roles[1]],
    roles.map((r, i) => (i === 1 ? { ...r, permissions: "8" } : r)),
    roles.map((r, i) => (i === 1 ? { ...r, managed: true } : r)),
  ])
    expect(() => roleMap(list, guild)).toThrow()
})
it("setup preserves private fields and never replaces existing conflicting IDs", () => {
  const input = "DISCORD_BOT_TOKEN=synthetic\r\nCANON_WRITES=off\r\nDISCORD_TA_ROLE=\r\n"
  const values = roleMap(roles, guild)
  const text = mergeSettings(input, values)
  expect(text).toContain("DISCORD_BOT_TOKEN=synthetic")
  expect(text).toContain("CANON_WRITES=off")
  expect(mergeSettings(text, values)).toBe(text)
  expect(() => mergeSettings(text, { DISCORD_TA_ROLE: guild })).toThrow()
  expect(() => mergeSettings(text, { DISCORD_BOT_TOKEN: guild })).toThrow()
})
it("the suggested installation locks the selected guild and requests view and history only", () => {
  const p = new URL(installation(roles[1].id, guild)).searchParams
  expect(p.get("guild_id")).toBe(guild)
  expect(p.get("disable_guild_select")).toBe("true")
  expect(p.get("permissions")).toBe("66560")
  expect(p.get("scope")).toBe("bot applications.commands")
})
