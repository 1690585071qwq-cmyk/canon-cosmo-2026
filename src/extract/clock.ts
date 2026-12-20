import type { Parse, Span } from "../core/model"

export const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

// Read the words next to each clock, bounded by its neighbours. A second
// activity in the same sentence must not erase a well-labelled exam start.
const boundary = /[.,!?;，。！？；、\n]|\b(?:and|then|but|while)\b/i
// Scope "unchanged" to the start or an unqualified timetable label.
// "Check-in time is unchanged" must not veto an explicit new exam time.
const sameTime =
  /(?:\b(?:exam(?:ination)?|start(?:ing)?|exam start)\s+|^(?:(?:(?:section\s*[ab]|(?:both|all) sections)\s*[:·-]?\s*)?(?:the\s+)?))time\s+(?:(?:is|remains?|will remain|will be)\s+)?(?:unchanged|(?:(?:stays?|remains?)\s+)?the same)\b|\bno change to (?:the )?(?:exam |start )?time\b/i
const sameTimeZh =
  /(?:开考|考试|^([AB]\s*班|两个?班|全班)?\s*[:：]?\s*(?:开始|原定)?)时间\s*(?:保持|仍然|依旧)?(?:不变|未变|维持原定|照旧)|(?:考试|开考)(?:时间)?照旧/i
const alternative = /\b(?:or|either)\b|或/i
const unlabelledPair = /^(?:and|to|until|through|和|及|与|至|到|[\s,，、/|&~–—-]*)$/i
const informal =
  /(?:\b(?:or|at|around|until|from|to)\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight)\b|\d\s*点|[一二三四五六七八九十]点|\d\s*[ap]\.?m\.?\b|(?:下午|晚上|中午|凌晨|午夜|傍晚)\s*(?:0?\d|1[0-2]):\d\d)/i

// Affirmative contexts only. For example "the bus starts at" does not
// have an exam/section subject, even if the notice starts with "Section B".
const englishStart =
  /(?:^|\b(?:exam(?:ination)?|midterm|test|section\s*[ab]|(?:all|both) sections|it)\s+)(?:(?:now|will|only|is|has|been)\s+)*(?:starts?|begins?|starting|meets?|returns?|rescheduled|moved|changed|start time|time)\s*(?:(?:at|to|is|for)\s*)?[:=-]?$/i
const chineseStart =
  /(?:开考|开考时间|开始考试|考试(?:开始|时间|开始时间)|期中考时间|笔试时间)(?:为|是|于|定于|将于|安排在|调整为|改为|改到|提前至|推迟至|恢复至|从)?\s*[:：]?$/i
const afterStart =
  /^(?:(?:正式|准时)?(?:开考|开始考试|考试开始|开卷考试)|(?:exam|midterm|test)\s+(?:starts?|begins?)\b)/i
const bareStart = /^(?:starts?|begins?|开始|考试|考|开考)(?:$|\s*(?:在|于|请|带|可|UTC|GMT))/i
const endOrTask =
  /^(?:前|后|之前|以前|结束|入场|进场|签到|交卷|截止|关门|散场|开始\s*(?!考试|$)|(?:is\s+)?(?:the\s+)?(?:end|finish|deadline|arrival|check[- ]?in|doors?)\b)/i
const nonStart =
  /(?:\b(?:ends?|finishes?|closes?|due|arriv(?:e|es|al|ing)|doors?|gates?|check[- ]?in|sign[- ]?in|registration|deadline|entry|admission|office hours?)\b|截止|结束|入场|进场|签到|交卷|到达|报到|到场|开门|关门|集合|答疑|散场|发卷|安检)\s*(?:(?:opens?|close[sd]?|starts?|begins?|at|by|is|from|time|时间|开始|于|为|在)\s*)*[:：]?$/i

// Dates and zones are checked separately by noticeConcern. Remove calendar
// labels in the local context, never in the original string used for quotes.
const dateLabels =
  /\b(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b\d{1,4}(?:[/-]\d{1,4}){1,2}\b|(?:\d{1,4}\s*[年月日号]|(?:周|星期)[一二三四五六日天])|\b\d{1,4}(?:st|nd|rd|th)?\b/gi
const schedulePrefix =
  /(?:^|\b(?:section\s*[ab]|(?:both|all) sections|exam(?:ination)?|midterm)|[AB]\s*班|两班|全班|考试|期中考|笔试)\s*(?:only\s*)?(?:at|is|[于在]|[:·-])?$/i
const scheduleSuffix =
  /^(?:$|在(?:教室|实验室|机房|[A-Z]\d)|带|考$|开考|(?:in|room|hall|lab|bring|on|utc|gmt|[a-z]\d{2,4})\b)/i

function role(left: string, right: string, hasNext: boolean): "start" | "other" | "unknown" {
  const clauses = left.normalize("NFKC").split(boundary)
  const local = clauses.at(-1)!.trim()
  const before = local
    .replace(dateLabels, " ")
    .replace(/\b(section\s*[ab]|(?:both|all) sections)\s*[:·–—-]\s*/gi, "$1 ")
    .replace(/\(\s*\)|\bon\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  const after = right
    .normalize("NFKC")
    .split(boundary, 1)[0]
    .trim()
    .replace(/^[—–-]\s*/, "")
  // In "start 15:45 end 17:45", "end" belongs to the next clock.
  if (endOrTask.test(after) && !(hasNext && nonStart.test(after))) return "other"
  if (afterStart.test(after)) return "start"
  if (nonStart.test(before)) return "other"
  const secondarySubject =
    /\b(?:for|of|before|after|during) (?:the )?(?:exam(?:ination)?|test|midterm)\b/i
  if (secondarySubject.test(before)) return "other"
  if (englishStart.test(before) || chineseStart.test(before)) return "start"
  // A bare "开始" inherits a timetable subject, never an arbitrary noun.
  const shorthand =
    schedulePrefix.test(before) &&
    (local !== "" ||
      clauses.length === 1 ||
      /(?:section\s*[ab]|(?:both|all) sections|exam|midterm|[AB]\s*班)(?:\s+only)?\s*$/i.test(
        clauses.at(-2)!,
      ))
  if (bareStart.test(after) && (shorthand || !local)) return "start"
  // Strict, compact timetable rows such as "Section B at 09:45 in C309".
  // Unfamiliar subjects and predicates require a human decision.
  if (shorthand && scheduleSuffix.test(after)) return "start"
  return "unknown"
}

export function readStart(text: string, p: Parse) {
  // Only length-preserving substitutions before slicing: the displayed
  // quotation and JS offsets must refer to the original UTF-16 string.
  const masked = text
    .replace(/[０-９：]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\b(?:utc|gmt)\s*[+\-−]\s*\d\d?:\d\d\b|<@!?\d+>/gi, (m) => " ".repeat(m.length))
  const warn = (message: string) => {
    p.timeReview = message
    p.warnings.push(message)
  }
  if (
    masked
      .split(boundary)
      .some((clause) => sameTime.test(clause.trim()) || sameTimeZh.test(clause.trim()))
  )
    return warn("The notice says the exam time is unchanged. Time was left unselected.")
  if (informal.test(masked.normalize("NFKC"))) return warn("Enter an unambiguous 24-hour exam start.")
  const clocks = [...masked.matchAll(/(?<![\d:])\d{1,2}:\d\d(?![\d:])/g)]
  if (!clocks.length) return
  const starts: Span[] = []
  let uncertain = false
  for (const [i, m] of clocks.entries()) {
    const start = m.index!,
      end = start + m[0].length
    const prev = clocks[i - 1],
      next = clocks[i + 1]
    const left = masked.slice(Math.max(prev ? prev.index! + prev[0].length : 0, start - 96), start)
    const right = masked.slice(end, Math.min(next?.index ?? masked.length, end + 96))
    // Only a choice between clocks is a time ambiguity. "Pen or pencil"
    // in a different clause does not make a clearly stated start ambiguous.
    if (prev) {
      const gap = masked.slice(prev.index! + prev[0].length, start)
      if (alternative.test(gap) || unlabelledPair.test(gap.trim()))
        return warn("Check the alternative times before entering the exam start.")
    }
    // A replacement clause points back to an old decision.
    if (
      /(?:\breplaces?\s+(?:(?:my|our|the|previous|earlier)\s+)*|取代(?:原定)?|替代(?:原定)?)$/i.test(
        left,
      ) &&
      /^\s*(?:update|notice|announcement|的通知|的安排)/i.test(right)
    )
      continue
    const kind = role(left, right, !!next)
    if (kind === "other") continue
    // A clock with no exam predicate cannot outvote an independently
    // stated start. Two explicit starts always require manual review.
    if (kind === "unknown") continue
    if (!clockPattern.test(m[0].padStart(5, "0"))) uncertain = true
    else starts.push({ start, end, raw: text.slice(start, end) })
  }
  if (uncertain || starts.length !== 1) {
    return warn(
      starts.length > 1 ? "Check conflicting times." : "No clear exam start. Other times were left out.",
    )
  }
  const s = starts[0]
  p.spans.time = s
  p.values.time = masked.slice(s.start, s.end).padStart(5, "0")
  if (clocks.length > 1) warn("Check the exam start. Other times in the notice were left out.")
}
