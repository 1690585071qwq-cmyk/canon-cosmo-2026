import { examplePin } from "../../core/pin"
import { initial, M6, recordPost } from "../../demo/scenario"

// Use the same ledger and pin body as the public demo. A fixed timestamp
// keeps all participants on the same task, even when they open it days apart.
export function firstUse() {
  const original = initial()
  const pin = examplePin(original, 2)
  const state = recordPost(original, M6, "D6")
  return { pin, state }
}

export const tools = {
  audit: "核对置顶",
  history: "通知记录",
  summary: "当前摘要",
  trail: "展开变动",
} as const
export type Used = keyof typeof tools
export type Start = { code: string; at: number }

export function begin(): Start {
  const id = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).toUpperCase().padStart(8, "0")
  return { code: id, at: performance.now() }
}

// One readable, participant-approved text. No account, free-form identifiers,
// absolute timestamps, event logs, uploads or answers in a query string.
export function receipt(start: Start, fields: FormData, used: readonly Used[], end: number) {
  const read = (key: string) =>
    String(fields.get(key) ?? "")
      .replace(/[\s\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]+/gu, " ")
      .trim() || "未填"
  return [
    "Canon W1 · " + start.code,
    "决定：" + read("choice"),
    "A 班：" + read("timeA") + " ｜ " + read("refA"),
    "B 班：" + read("timeB") + " ｜ " + read("refB"),
    "理由：" + read("why"),
    "卡点：" + read("friction"),
    "外部帮助：" + read("help"),
    "操作：" + (used.map((t) => tools[t]).join("、") || "未打开工具"),
    "页面计时：" + Math.max(0, Math.round((end - start.at) / 1000)) + " 秒",
    "许可：" + (fields.get("aggregate") === "yes" ? "可匿名汇总，勿引用原话" : "仅供内部改进"),
  ].join("\n")
}
