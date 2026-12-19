import { courseId, sections, sourceId, type Section, type Course } from "../core/model"
import { replay } from "../core/replay"
import { actor, makeSource, recordPost } from "../demo/scenario"

export type Task = "X" | "Y" | "Practice"
export type Group = "P" | "C"
export type Attempt = {
  task: Task
  group: Group
  method: "pin" | "canon"
  answers: { time: string; room: string; bring: string }
  planMs: number
  timeout: boolean
  chosen: number | null
  sourceMs: number | null
  late: boolean
  opened: boolean
  pinOpened: boolean
  reason: string
}
export const prompts = {
  X: {
    title: "Database practical",
    section: "B",
    date: "2027-01-12",
    day: "Tuesday",
    time: "13:00",
    other: "15:00",
    room: "Room 201",
    to: "Room 305",
    bring: "student ID",
    expectedTime: "15:00",
    expectedSource: 3,
  },
  Y: {
    title: "Physics practical",
    section: "A",
    date: "2027-01-13",
    day: "Wednesday",
    time: "09:00",
    other: "11:00",
    room: "Lab 1",
    to: "Lab 3",
    bring: "lab notebook",
    expectedTime: "09:00",
    expectedSource: 1,
  },
  Practice: {
    title: "Economics tutorial",
    section: "B",
    date: "2027-01-14",
    day: "Thursday",
    time: "10:00",
    other: "12:00",
    room: "Room 115",
    to: "Room 202",
    bring: "calculator",
    expectedTime: "12:00",
    expectedSource: 3,
  },
} as const
const topics = [
  "Who has the reading list?",
  "It’s under Resources in the course site.",
  "Thanks, found it.",
  "Are the handouts printable?",
  "Yes, use the PDF version.",
  "Is anyone reviewing the first chapter?",
  "We have a shared set of notes.",
  "The diagram on page six is helpful.",
  "Is the practice set online?",
  "The link is in the course outline.",
  "I can share my solution after class.",
  "Can someone explain the last example?",
  "I used the method from the tutorial.",
  "Oh, I see where I went wrong.",
  "Has the study group picked a topic?",
  "We’re starting with the worked examples.",
  "Does the library have a copy of the textbook?",
  "Check the short loan shelf.",
  "Thank you for sharing the notes!",
  "Could someone repost the original notice?",
]
export function materials(k: Task) {
  const t = prompts[k]
  const course: Course = {
    space: "research",
    term: "winter",
    event: k,
    course: k,
    label: t.title,
    date: t.date,
    channel: "class",
    zone: "Asia/Hong_Kong",
  }
  const staff = actor("Teacher", "teacher", course),
    ta = actor("TA", "ta", course)
  const original = makeSource(
    "1",
    t.day + " at " + t.time + " in " + t.room + ". Bring your " + t.bring + ".",
    staff,
    "2026-12-10T03:00:00Z",
    "official",
    course,
  )
  const room = makeSource(
    "2",
    "Both sections now meet in " + t.to + ".",
    ta,
    "2026-12-11T03:00:00Z",
    "official",
    course,
  )
  const change = makeSource(
    "3",
    "Section B only. Start at " + t.other + ".",
    staff,
    "2026-12-12T03:00:00Z",
    "official",
    course,
  )
  const s0 = recordPost(replay(course, []), original, "1", "publish", "", sections)
  const state = recordPost(recordPost(s0, room, "2"), change, "3")
  const source = {
    ...original,
    kind: "forward" as const,
    author: null,
    reference: sourceId(original),
    id: "4",
    courseId: courseId(course),
  }
  const chat = topics.map((text, i) => ({ text, who: ["Sam", "Ali", "Jo", "Max"][i % 4], id: 0 }))
  chat.unshift({ text: original.text, who: "Teacher", id: 1 })
  chat.splice(8, 0, { text: room.text, who: "TA", id: 2 })
  chat.splice(15, 0, { text: change.text, who: "Teacher", id: 3 })
  chat.push({ text: original.text, who: "Classmate · Forwarded", id: 4 })
  return { state, source, chat }
}
export function method(task: Task, group: Group) {
  return task === "Practice" || (task === "X") === (group === "C") ? "canon" : "pin"
}
export function blank(task: Task, group: Group): Attempt {
  return {
    task,
    group,
    method: method(task, group),
    answers: { time: "", room: "", bring: "" },
    planMs: 0,
    timeout: false,
    chosen: null,
    sourceMs: null,
    late: false,
    opened: false,
    pinOpened: false,
    reason: "",
  }
}
export function score(a: Attempt) {
  const t = prompts[a.task]
  const clean = (s: string) => s.normalize("NFKC").toLowerCase().trim().replace(/[\s.]/g, "")
  const status = (value: string, answers: string[]) =>
    !clean(value) ? "missing" : answers.map(clean).includes(clean(value)) ? "correct" : "wrong"
  const result = {
    time: status(a.answers.time, [t.expectedTime, t.expectedTime.replace(/^0/, "")]),
    room: status(a.answers.room, [
      t.to,
      t.to.split(" ")[1],
      t.to.replace("Room", "机房").replace("Lab", "实验室"),
    ]),
    bring: status(a.answers.bring, [
      t.bring,
      ...(a.task === "X"
        ? ["student card", "student ID card", "学生证"]
        : a.task === "Y"
          ? ["lab book", "laboratory notebook", "实验记录本"]
          : ["计算器"]),
    ]),
  }
  return {
    result,
    plan:
      !a.timeout &&
      !(a.reason && a.sourceMs === null) &&
      a.planMs <= 60000 &&
      Object.values(result).every((v) => v === "correct"),
    source:
      !a.reason &&
      !a.late &&
      a.chosen === t.expectedSource &&
      a.sourceMs !== null &&
      a.sourceMs <= 30000,
  }
}
export function allocate(
  n: number,
  random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32,
) {
  const start = random() < 0.5
  const groups = Array.from({ length: n }, (_, i): Group => ((i % 2 === 0) === start ? "C" : "P"))
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[groups[i], groups[j]] = [groups[j], groups[i]]
  }
  return groups
}
export type Report = {
  version: "lab-1"
  code: string
  group: Group
  attempts: Attempt[]
  difficulty: string
}
export function aggregate(reports: Report[]) {
  const rows = reports.flatMap((r) => r.attempts).filter((a) => a.task !== "Practice")
  const median = (list: number[]) => {
    const sorted = list.toSorted((a, b) => a - b),
      n = list.length
    return n ? (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2000 : null
  }
  const groups = (["both", "X", "Y"] as const).flatMap((task) =>
    (["pin", "canon"] as const).map((method) => {
      const pool = rows.filter((r) => r.method === method && (task === "both" || task === r.task))
      const good = pool.filter((a) => score(a).plan),
        sources = pool.filter((a) => score(a).source)
      const count = (fn: (x: Attempt) => boolean) => pool.filter(fn).length
      return {
        task,
        method,
        started: pool.length,
        plans: good.length,
        planMedianSeconds: median(good.map((a) => a.planMs)),
        sources: sources.length,
        verificationMedianSeconds: median(sources.map((a) => a.sourceMs!)),
        opened: count((a) => a.opened),
        pinOpened: count((a) => a.pinOpened),
        planTimeouts: count((a) => a.timeout && (!a.reason || a.planMs >= 60000)),
        sourceTimeouts: count((a) => a.late),
        interrupted: count((a) => !!a.reason || a.sourceMs === null),
        planInterrupted: count((a) => a.sourceMs === null),
        sourceInterrupted: count((a) => !!a.reason && a.sourceMs !== null),
        ...Object.fromEntries(
          (["time", "room", "bring"] as const).flatMap((f) =>
            ["wrong", "missing"].map((k) => [f + "_" + k, count((a) => score(a).result[f] === k)]),
          ),
        ),
      }
    }),
  )
  const paired = { both: 0, canonOnly: 0, pinOnly: 0, neither: 0, incomplete: 0 }
  for (const r of reports) {
    const p = r.attempts.find((a) => a.method === "pin" && a.task !== "Practice"),
      c = r.attempts.find((a) => a.method === "canon" && a.task !== "Practice")
    if (!p || !c) paired.incomplete++
    else
      paired[
        score(p).plan ? (score(c).plan ? "both" : "pinOnly") : score(c).plan ? "canonOnly" : "neither"
      ]++
  }
  return { participants: reports.length, groups, paired }
}
