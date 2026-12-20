import { type Actor, type Course, type Role, courseId, sections } from "../core/model"
import type { Member, Message } from "./http"
export type Settings = {
  app: string
  course: Course
  writes: boolean
  roles: Partial<Record<Role, string>>
}
export function settings(env: NodeJS.ProcessEnv = process.env): Settings {
  return {
    app: env.DISCORD_APPLICATION_ID ?? "",
    writes: env.CANON_WRITES === "on",
    course: {
      space: env.DISCORD_GUILD_ID ?? "",
      channel: env.DISCORD_CHANNEL_ID ?? "",
      event: "midterm",
      course: "CS101",
      term: "2026-27",
      label: "CS101 midterm",
      zone: "Asia/Hong_Kong",
      date: "2027-01-15",
    },
    roles: {
      "Course lead": env.DISCORD_LEAD_ROLE,
      Teacher: env.DISCORD_TEACHER_ROLE,
      TA: env.DISCORD_TA_ROLE,
    },
  }
}
export function identify(config: Settings, m: Member): Actor {
  const configured = Object.values(config.roles).filter(Boolean)
  if (new Set(configured).size !== configured.length)
    return { id: m.user.id, role: "Student", sections, courseId: courseId(config.course) }
  const role =
    (["Course lead", "Teacher", "TA"] as const).find(
      (r) =>
        config.roles[r] &&
        config.roles[r] !== config.course.space &&
        m.roles?.includes(config.roles[r]!),
    ) ?? "Student"
  return { id: m.user.id, role, sections, courseId: courseId(config.course) }
}
export interface DiscordApi {
  message(id: string): Promise<Message>
  member(id: string): Promise<Member>
}
export async function discordRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  if (!process.env.DISCORD_BOT_TOKEN) throw new Error("Bot token missing")
  const res = await fetch("https://discord.com/api/v10/" + path, {
    method,
    signal: AbortSignal.timeout(4500),
    cache: "no-store",
    redirect: "error",
    headers: {
      Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw Error("Discord API status " + res.status)
  return res.json() as Promise<T>
}
export function api(config: Settings): DiscordApi {
  const id = (s: string) => {
    if (!/^\d{1,22}$/.test(s)) throw Error("Invalid ID")
    return s
  }
  return {
    message: (post) => discordRequest("channels/" + id(config.course.channel) + "/messages/" + id(post)),
    member: (uid) => discordRequest("guilds/" + id(config.course.space) + "/members/" + id(uid)),
  }
}
