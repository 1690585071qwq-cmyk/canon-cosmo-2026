import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

// Accept the finite receipt format emitted by gateway.ts. No copied text,
// command payload, filenames, server identifiers or credentials are exported.
const values = {
  operation: [
    "check",
    "publish",
    "flag",
    "resolve",
    "section-A",
    "section-B",
    "pin-text",
    "edit-publish",
    "edit-flag",
    "edit-resolve",
    "save-publish",
    "save-flag",
    "save-resolve",
    "denied",
    "other",
  ],
  role: ["Student", "TA", "Teacher", "Course lead", "none"],
  result: [
    "both-sections",
    "section",
    "notice",
    "none",
    "saved",
    "retry",
    "preview",
    "pin",
    "pin-text",
    "unavailable",
  ],
  outcome: [
    "delivered",
    "modal",
    "out-of-scope",
    "privacy-unconfirmed",
    "content-mismatch",
    "unavailable",
    "callback-failed",
    "privacy-failed",
    "handler-failed",
    "edit-failed",
  ],
  channelTest: ["source-readable-reply-not-found", "reply-visible", "inconclusive"],
}
const keys = [
  ...Object.keys(values),
  "count",
  "ackMs",
  "gapSeconds",
  "delayMs",
  "totalMs",
  "ackPrivate",
  "finalPrivate",
  "match",
]
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid receipt. Review this log privately before exporting.")
}
function safeRow(input: string) {
  let row: Record<string, unknown>
  try {
    row = JSON.parse(input)
  } catch {
    throw Error("Invalid receipt format.")
  }
  requireValid(row && typeof row === "object" && Object.keys(row).every((k) => keys.includes(k)))
  const kind = (key: keyof typeof values) => {
    const v = row[key]
    requireValid(typeof v === "string" && values[key].includes(v))
    return v
  }
  const number = (key: string) => {
    const v = row[key]
    requireValid(typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v < 10000000)
    return v
  }
  const flag = (key: string) => {
    const v = row[key]
    requireValid(v === null || typeof v === "boolean")
    return v
  }
  return {
    count: number("count"),
    operation: kind("operation"),
    role: kind("role"),
    delayMs: number("delayMs"),
    gapSeconds: row.gapSeconds === null ? null : number("gapSeconds"),
    ackMs: row.ackMs === null ? null : number("ackMs"),
    totalMs: number("totalMs"),
    ackPrivate: flag("ackPrivate"),
    finalPrivate: flag("finalPrivate"),
    match: flag("match"),
    result: kind("result"),
    outcome: kind("outcome"),
    channelTest: Object.hasOwn(row, "channelTest") ? kind("channelTest") : null,
  }
}
export function exportSession(log: string) {
  const [banner, ...lines] = log
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
  requireValid(/^Canon gateway ready · writes (enabled|disabled)( · slow checks)?$/.test(banner))
  const rows = lines.map(safeRow).sort((a, b) => a.count - b.count)
  requireValid(rows.every((r, i) => r.count === i + 1))
  return { writes: banner.includes("enabled"), rows }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const logs = process.argv.slice(2)
  requireValid(logs.length > 0 && new Set(logs).size === logs.length)
  const sessions = logs.map((file) => exportSession(readFileSync(file, "utf8")))
  process.stdout.write(JSON.stringify(sessions, null, 2) + "\n")
}
