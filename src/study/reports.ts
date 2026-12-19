import { aggregate, method, type Report } from "./tasks"
import { compareCost, type MaintenanceRow } from "./maintain"

export type MaintenanceReport = {
  version: "maint-1"
  role: "Teacher" | "Teaching assistant" | "Student volunteer"
  first: "canon" | "pin"
  setupSeconds: { pin: number | null; canon: number | null }
  rows: MaintenanceRow[]
}
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v)
const ms = (v: unknown, limit: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= limit
const setup = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v) && v >= 0)
const short = (v: unknown) => typeof v === "string" && v.length <= 80
function validate(r: unknown): asserts r is Report | MaintenanceReport {
  const fail = () => {
    throw Error(
      "Invalid report. Re-export the original, check version, sequence and timing, then retry.",
    )
  }
  if (!obj(r)) return fail()
  if (r.version === "lab-1") {
    if (
      typeof r.code !== "string" ||
      !/^[A-Z0-9]{3,8}$/.test(r.code) ||
      (r.group !== "C" && r.group !== "P") ||
      !Array.isArray(r.attempts) ||
      r.attempts.length < 1 ||
      r.attempts.length > 2
    )
      return fail()
    for (const [i, a] of r.attempts.entries()) {
      const task = i ? "Y" : "X"
      if (
        !obj(a) ||
        a.task !== task ||
        a.group !== r.group ||
        a.method !== method(task, r.group) ||
        !obj(a.answers) ||
        ![a.answers.time, a.answers.room, a.answers.bring].every(short) ||
        !ms(a.planMs, 60000) ||
        (a.sourceMs !== null && !ms(a.sourceMs, 30000)) ||
        ![null, 1, 2, 3, 4].includes(a.chosen as number | null) ||
        ![a.timeout, a.late, a.opened, a.pinOpened].every((b) => typeof b === "boolean") ||
        (a.reason !== "" && a.reason !== "Interface interrupted") ||
        (a.opened && a.method === "pin") ||
        (a.chosen !== null && (a.sourceMs === null || a.reason || a.late)) ||
        (a.sourceMs === null && !a.reason) ||
        (a.late && a.sourceMs !== 30000) ||
        (a.timeout && !a.reason && a.planMs !== 60000)
      )
        return fail()
    }
  } else if (r.version === "maint-1") {
    if (
      !["Teacher", "Teaching assistant", "Student volunteer"].includes(String(r.role)) ||
      typeof r.role !== "string" ||
      (r.first !== "pin" && r.first !== "canon") ||
      !obj(r.setupSeconds) ||
      !setup(r.setupSeconds.pin) ||
      !setup(r.setupSeconds.canon) ||
      !Array.isArray(r.rows) ||
      r.rows.length !== 6
    )
      return fail()
    for (const [i, a] of r.rows.entries()) {
      if (
        !obj(a) ||
        a.task !== (i < 3 ? "U" : "V") ||
        a.step !== (i % 3) + 1 ||
        a.method !== ((r.first === "canon") === i < 3 ? "canon" : "pin") ||
        !ms(a.ms, 180000) ||
        !ms(a.errors, 100000) ||
        ![a.help, a.manual, a.completed].every((b) => typeof b === "boolean") ||
        (a.ms === 180000 && a.completed)
      )
        return fail()
    }
  } else fail()
}
export function review(input: unknown[]) {
  if (!input.length) throw Error("Choose at least one consented export.")
  const students: Report[] = [],
    maintainers: MaintenanceReport[] = []
  const seen = new Set<string>()
  for (const data of input) {
    validate(data)
    if (data.version === "lab-1") {
      if (seen.has(data.code))
        throw Error("Duplicate student code. Check the start log before including this session.")
      seen.add(data.code)
      students.push(data)
    } else {
      const key = JSON.stringify(
        data.rows.map((a) => [a.task, a.method, a.step, a.ms, a.errors, a.help, a.completed, a.manual]),
      )
      if (seen.has(key)) throw Error("Duplicate maintenance session. Check the export.")
      seen.add(key)
      maintainers.push(data)
    }
  }
  return {
    ...aggregate(students),
    maintainers: maintainers.map(({ role, first, rows, setupSeconds }) => ({
      role,
      first,
      setupSeconds: { pin: setupSeconds.pin, canon: setupSeconds.canon },
      ...compareCost(rows),
      steps: rows.map(({ task, method, step, ms, errors, manual, help, completed }) => ({
        task,
        method,
        step,
        ms,
        errors,
        manual,
        help,
        completed,
      })),
    })),
  }
}
export type Review = ReturnType<typeof review>
