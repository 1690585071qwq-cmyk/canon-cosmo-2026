import type { Field, Parse, Section } from "../core/model"
export const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
export const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}]/gu, "")
export function similarity(a: string, b: string) {
  const grams = (s: string) => {
    const x = Array.from(normalize(s))
    return new Set(x.slice(2).map((_, i) => x.slice(i, i + 3).join("")))
  }
  const l = grams(a),
    r = grams(b),
    common = [...l].filter((g) => r.has(g)).length
  const union = l.size + r.size - common
  return { left: l.size, right: r.size, common, union, score: union ? common / union : 0 }
}
export function same(field: Field, a: string, b: string) {
  const tidy = (s: string) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")
  return field === "time" ? a === b : tidy(a) === tidy(b)
}
export function otherExam(text: string) {
  return (
    /\b(?:make[- ]?up|resit|retake|finals?|quiz)\b|补考|期末|重考|缓考|测验/i.test(text) ||
    [...text.matchAll(/\b(?:CS|MATH|BIO|STAT|PHYS|CHEM|ECON|ENG|COMP)[ -]?\d{2,4}\b/gi)].some(
      (m) => normalize(m[0]) !== "cs101",
    )
  )
}
export function extract(text: string): Parse {
  const warnings: string[] = []
  const p: Parse = { scope: [], values: {}, spans: {}, warnings }
  // Consume joined labels first so "Section A & B" cannot become A only.
  const remaining = text.replace(
    /\bsections?\s*([ab])\s*(?:and|&|\/)\s*(?:section\s*)?(?!\1)([ab])\b|([ab])\s*(?:班)?\s*(?:、|和|与|及|&|\/)\s*(?!\3)([ab])\s*班/gi,
    "both sections",
  )
  const both = /\b(?:all|both) sections\b|两班|全班|两个班/i.test(remaining)
  const scopes = [...remaining.matchAll(/\bsection\s*([AB])\b|([AB])\s*班/gi)].map(
    (m) => (m[1] || m[2]).toUpperCase() as Section,
  )
  if (new Set(scopes).size === 1 && !both) p.scope = [scopes[0]]
  else if (!scopes.length && both) p.scope = ["A", "B"]
  if (!p.scope.length) warnings.push("Select the intended section.")
  const unique = (field: Field, re: RegExp, transform: (s: string) => string = (s) => s) => {
    const matches = [...text.matchAll(re)]
    if (!matches.length) return
    if (matches.length !== 1) {
      warnings.push("Check repeated or conflicting " + field + " values.")
      return
    }
    const m = matches[0],
      raw = m[1] ?? m[0],
      start = m.index! + m[0].lastIndexOf(raw)
    p.values[field] = transform(raw)
    p.spans[field] = { start, end: start + raw.length, raw }
  }
  // An explicit replacement clause names an old time. Mask it without moving UTF-16 offsets.
  // Full-width digits occupy one UTF-16 unit each. Normalize just these
  // characters for detection and take the quote from the original text.
  const masked = text
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .replace(/this replaces my \d{1,2}:\d{2} update\b|\b(?:utc|gmt)\s*[+\-−]\s*\d\d?:\d\d\b/gi, (m) =>
      " ".repeat(m.length),
    )
  const ambiguous =
    otherExam(text) ||
    /\b(?:tomorrow|yesterday|next week|make[- ]?up|resit|cancel(?:led|ed)?|instead of|not|except|no longer)\b|明天|后天|补考|取消|不是|不在|改期|别去/i.test(
      text,
    )
  if (ambiguous) {
    warnings.push("Confirm the event, date and wording manually.")
    return p
  }
  // Keep the offsets in the original string. A 15:30 door or check-in
  // time does not imply a 15:30 exam. Separate clauses may still name a start.
  const startOnly = masked.replace(/[^,.!?;\n，。！？；]+/g, (clause) => {
    if (
      !/\d{1,2}[:：]\d\d/.test(clause) ||
      !/\b(?:doors?|gates?|arriv(?:e|al|ing|es)|check[- ]?in|sign[- ]?in|registration|office hours?|admission|entry|deadline|ends?|finishes|closes?|due)\b|入场|到场|到达|进场|集合|签到|报到|截止|结束|交卷|散场|答疑|开门|关门/i.test(
        clause,
      )
    )
      return clause
    p.hasOtherClock = true
    return " ".repeat(clause.length)
  })
  if (p.hasOtherClock)
    warnings.push("An arrival, closing or other time was excluded. Check the exam start separately.")
  if (
    /(?:\b(?:or|at|around|until|from|to)\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight)\b|\d\s*点|[一二三四五六七八九十]点|\d\s*[ap]\.?m\.?\b|(?:下午|晚上|中午|凌晨|午夜|傍晚)\s*(?:0?\d|1[0-2]):\d\d)/i.test(
      startOnly.normalize("NFKC"),
    )
  )
    warnings.push("Enter an unambiguous 24-hour time.")
  else {
    const times = [...startOnly.matchAll(/(?<![\d:])(\d{1,2}[:：]\d\d)(?![\d:])/g)]
    if (times.length === 1) {
      const m = times[0],
        v = m[1].replace("：", ":").padStart(5, "0")
      if (clockPattern.test(v)) {
        p.values.time = v
        p.spans.time = {
          start: m.index!,
          end: m.index! + m[1].length,
          raw: text.slice(m.index!, m.index! + m[1].length),
        }
      } else warnings.push("Enter a valid 24-hour time.")
    } else if (times.length > 1) warnings.push("Check conflicting times.")
  }
  unique(
    "room",
    /\b(?:room\s+([a-z]\d{2,4})|hall\s+[a-z\d]+|(?:room|lab|building|east|west)\s+[a-z]?\d{1,4}|[a-z]\d{2,4})\b|(?:机房|实验室|[东西南北]楼|教室)\s*\d{1,4}/gi,
  )
  unique(
    "bring",
    /\b(?:one|1|two|2)\s+A4\s+sheets?\b|\b(?:student ID|lab notebook|calculator)\b|学生证|实验记录本|校卡|笔记本|一张\s*A4\s*纸/gi,
  )
  if (
    /\b(?:do not bring|forbidden|prohibited|no|without|can't|cannot)\b|禁止|不能带|不可带|不带|不允许|无需/i.test(
      text,
    )
  ) {
    delete p.values.bring
    delete p.spans.bring
    warnings.push("Check the materials policy manually.")
  }
  return p
}
