export function verifyCommands(installed: { name: string; type: number }[], expected: string[]) {
  const present = installed.filter((c) => c.type === 3).map((c) => c.name)
  if (expected.some((name) => present.filter((n) => n === name).length !== 1))
    throw Error("Discord did not return all expected guild message commands. Verify the installation.")
}

export type LabRole = { id: string; name: string; permissions: string; managed: boolean }
export function roleMap(roles: LabRole[], guild: string) {
  const everyone = roles.find((r) => r.id === guild)
  if (!everyone) throw Error("Missing baseline role.")
  const baseline = BigInt(everyone.permissions)
  // Display roles may be created by the desktop client with ordinary @everyone permissions.
  // Never accept an integration, a duplicate, or a role that grants any extra permission.
  const result: Record<string, string> = {}
  for (const [suffix, name] of [
    ["LEAD", "Canon Lead"],
    ["TEACHER", "Canon Teacher"],
    ["TA", "Canon TA"],
  ]) {
    const list = roles.filter((r) => r.name === name)
    if (
      list.length !== 1 ||
      list[0].id === guild ||
      list[0].managed ||
      (BigInt(list[0].permissions) & ~baseline) !== 0n ||
      (BigInt(list[0].permissions) & (8n | 32n | 268435456n)) !== 0n
    )
      throw Error("Create exactly one unprivileged " + name + " role before mapping it.")
    result["DISCORD_" + suffix + "_ROLE"] = list[0].id
  }
  if (new Set(Object.values(result)).size !== 3) throw Error("Role mappings must be distinct.")
  return result
}
export function installation(app: string, guild: string) {
  if (![app, guild].every((id) => /^\d{15,21}$/.test(id)))
    throw Error("Check application and guild IDs.")
  return (
    "https://discord.com/oauth2/authorize?" +
    new URLSearchParams({
      client_id: app,
      guild_id: guild,
      disable_guild_select: "true",
      integration_type: "0",
      scope: "bot applications.commands",
      permissions: String((1 << 10) | (1 << 16)),
    })
  )
}
export function mergeSettings(original: string, data: Record<string, string>) {
  let out = original
  for (const [name, value] of Object.entries(data)) {
    if (
      !/^DISCORD_(APPLICATION_ID|PUBLIC_KEY|LEAD_ROLE|TEACHER_ROLE|TA_ROLE)$/.test(name) ||
      !(/^[a-f0-9]{64}$/i.test(value) || /^\d{15,21}$/.test(value))
    )
      throw Error("Invalid mapping.")
    const pattern = new RegExp("^" + name + "=(.*)$", "gm")
    const matches = [...out.matchAll(pattern)]
    if (matches.length > 1 || (matches[0]?.[1].trim() && matches[0][1].trim() !== value))
      throw Error("Conflicting " + name + " in .env.local. Review manually.")
    if (matches.length) out = out.replace(pattern, name + "=" + value)
    else out = out.trimEnd() + "\n" + name + "=" + value + "\n"
  }
  return out
}
