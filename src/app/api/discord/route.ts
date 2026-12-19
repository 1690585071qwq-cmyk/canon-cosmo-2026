import { after } from "next/server"
import { receive } from "../../../discord/http"
export const runtime = "nodejs"
export const maxDuration = 30
export async function POST(request: Request) {
  const env = process.env
  return receive(request, {
    app: env.DISCORD_APPLICATION_ID || "",
    key: env.DISCORD_PUBLIC_KEY || "",
    guild: env.DISCORD_GUILD_ID || "",
    channel: env.DISCORD_CHANNEL_ID || "",
    handler: {
      async handle() {
        return { content: "Canon is not configured for this course yet." }
      },
    },
    schedule: after,
  })
}
