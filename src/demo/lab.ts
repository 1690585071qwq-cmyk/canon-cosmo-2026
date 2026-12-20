import sessions from "./lab-results.json" with { type: "json" }

export const receipts = sessions.flatMap(({ writes, rows }, i) =>
  rows.map((r) => ({ ...r, writes, session: i + 1, code: i + 1 + "." + r.count })),
)
export const seconds = (ms: number) => (ms / 1000).toFixed(3) + " s"
const complete = receipts.filter((r) => r.outcome === "delivered")
const regular = complete
  .filter((r) => !r.delayMs)
  .map((r) => r.totalMs)
  .sort((a, b) => a - b)
const ack = receipts.map((r) => r.ackMs).sort((a, b) => a - b)
const median = (a: number[]) => (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2
export const stats = {
  requests: receipts.length,
  acknowledgements: ack.filter((n) => n < 3000).length,
  medianAck: median(ack),
  maxAck: Math.max(...ack),
  replies: complete.length,
  private: complete.filter((r) => r.ackPrivate && r.finalPrivate && r.match).length,
  forms: receipts.filter((r) => r.outcome === "modal").length,
  writes: receipts.filter((r) => r.result === "saved").length,
  normal: regular.length,
  median: median(regular),
  p95: regular[Math.ceil(0.95 * regular.length) - 1],
  probes: receipts.filter((r) => r.channelTest !== null).length,
  absent: receipts.filter((r) => r.channelTest === "source-readable-reply-not-found").length,
}
export function findReceipt(code: string) {
  const row = receipts.find((r) => r.code === code)
  if (!row) throw Error("Missing lab receipt")
  return row
}
