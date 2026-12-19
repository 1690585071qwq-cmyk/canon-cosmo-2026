// Only preloaded into the disposable local Next process started by scripts/transport-smoke.ts.
// Intercept outbound Discord REST before Next captures fetch. No real token or webhook is used.
if (process.env.DISCORD_BOT_TOKEN !== "local-synthetic-only" || !process.send)
  throw Error("Use npm run test:transport")
const posts = JSON.parse(process.env.CANON_FIXTURES)
const sleep = require("node:timers/promises").setTimeout
globalThis.fetch = async (input, options) => {
  const req = new Request(input, options)
  const url = new URL(req.url)
  if (url.origin !== "https://discord.com") throw Error("Unexpected network request in fixture")
  const path = url.pathname
  const last = path.split("/").at(-1)
  if (req.method === "PATCH" && path.endsWith("/messages/@original")) {
    process.send({ fixture: true, path, reply: await req.json() })
    return Response.json({})
  }
  if (req.method === "GET" && path.includes("/members/")) {
    if (last === "999") await sleep(3200)
    return Response.json({
      user: { id: last },
      roles: last === "1" ? ["20"] : last === "3" ? ["30"] : [],
    })
  }
  if (req.method === "GET" && path.includes("/messages/") && posts[last])
    return Response.json(posts[last])
  return new Response(null, { status: 404 })
}
