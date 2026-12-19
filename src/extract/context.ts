// The selected exam owns its date. Never infer the date from delivery time or
// shift the exam based on the reader's device time zone.
type Concern = { kind: "date" | "zone" | "wording"; message: string }
const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
const monthName = String.raw`\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?`

function dateMismatch(s: string, date: string) {
  const [year, month, day] = date.split("-").map(Number)
  const compare = (m: string | number, d: string, y?: string) =>
    Number(m) !== month || Number(d) !== day || (y !== undefined && Number(y) !== year)
  for (const [, y, m, d] of s.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g))
    if (compare(m, d, y)) return true
  for (const [, y, m, d] of s.matchAll(/(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/g))
    if (compare(m, d, y)) return true
  // A short slash date may put the day first. Accept it only when its
  // interpretation identifies this event. Exclude ISO suffixes and time ranges.
  for (const [, a, sep, b, y] of s.matchAll(
    /(?<![\d:/.-])(\d{1,2})([/-])(\d{1,2})(?:\2(\d{4}|\d{2}))?(?![\d:/-])/g,
  )) {
    if (sep === "-" && !y && a.length === 1 && b.length === 1) continue
    const fullYear = y?.length === 2 ? "20" + y : y
    if (compare(a, b, fullYear) && compare(b, a, fullYear)) return true
    if (Number(a) !== Number(b) && Number(a) <= 12 && Number(b) <= 12) return true
  }
  const monthOf = (m: string) => months.indexOf(m.slice(0, 3)) + 1
  for (const [, m, d, y] of s.matchAll(
    new RegExp(monthName + String.raw`\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4})\b)?`, "g"),
  ))
    if (compare(monthOf(m), d, y)) return true
  for (const [, d, m, y] of s.matchAll(
    new RegExp(
      String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s+` + monthName + String.raw`(?:,?\s+(\d{4})\b)?`,
      "g",
    ),
  ))
    if (compare(monthOf(m), d, y)) return true
  const weekday = new Date(date + "T00:00:00Z").getUTCDay()
  for (const [word] of s.matchAll(
    /\b(?:sun(?:day)?|mon(?:day)?|tue(?:sday|s)?|wed(?:nesday)?|thu(?:rsday|rs?)?|fri(?:day)?|sat(?:urday)?)\b/g,
  ))
    if (weekdays.indexOf(word.slice(0, 3)) !== weekday) return true
  for (const [, w] of s.matchAll(/(?:星期|周|礼拜)([日天一二三四五六])/g))
    if ("日一二三四五六".indexOf(w === "天" ? "日" : w) !== weekday) return true
  return false
}
export function noticeConcern(text: string, date: string): Concern | undefined {
  const s = text.normalize("NFKC").toLowerCase().replaceAll("−", "-")
  if (
    /\b(?:today|tomorrow|tonight|yesterday|(?:next|last|this)\s+(?:week|(?:mon(?:day)?|tue(?:sday|s)?|wed(?:nesday)?|thu(?:rsday|rs?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)))\b|昨天|昨日|今天|今日|今晚|明天|明日|后天|(?:本|下|上|这)(?:周|星期|礼拜)/.test(
      s,
    )
  )
    return {
      kind: "date",
      message: "This post uses a relative date. Check the exam date with staff before relying on it.",
    }
  if (dateMismatch(s, date))
    return {
      kind: "date",
      message:
        "The date or weekday in this notice conflicts with " + date + ". Check the original event.",
    }
  const local = s.replace(/\b(?:utc|gmt)\s*\+\s*0?8(?::?00)?(?![\d:])/g, " ")
  if (
    /\b(?:utc|gmt|[pmce][ds]t|cet|cest|ist|bst|jst|kst|aest|aedt)\b|美东时间|美西时间|东京时间|伦敦时间/.test(
      local,
    )
  )
    return {
      kind: "zone",
      message: "Check the time zone. This exam uses UTC+8. Confirm the local time with the publisher.",
    }
  if (
    /[?]|\b(?:maybe|might|tentative(?:ly)?|proposed|possibly|pending|unconfirmed|rumou?r|if|would|could|may\s+(?:start|begin|meet|move|change|be))\b|暂定|待定|待确认|可能|如果|或许|听说|是否|据说|传闻|等通知|吗(?:[。!?,\s]|$)/.test(
      s,
    )
  )
    return {
      kind: "wording",
      message: "This may be a question or tentative plan. Ask for a confirmed notice.",
    }
  return undefined
}
