import { readFileSync } from "node:fs"
import { aggregate, allocate, method, type Report } from "../src/study/tasks"
const [command, ...args] = process.argv.slice(2)
if (command === "allocate") {
  const n = Number(args[0])
  if (!Number.isInteger(n) || n < 1 || n > 100) throw Error("Choose a sample size from 1 to 100.")
  console.log(allocate(n).join(" "))
} else if (command === "report" && args.length) {
  const seen = new Set<string>()
  const records: Report[] = args.map((path) => {
    const r = JSON.parse(readFileSync(path, "utf8")) as Report
    if (
      r.version !== "lab-1" ||
      !["C", "P"].includes(r.group) ||
      !r.code ||
      seen.has(r.code) ||
      r.attempts.length > 2 ||
      !r.attempts.length
    )
      throw Error("Invalid or duplicate report.")
    seen.add(r.code)
    r.attempts.forEach((a, i) => {
      if (
        a.task !== (i ? "Y" : "X") ||
        a.group !== r.group ||
        a.method !== method(a.task, a.group) ||
        !Number.isFinite(a.planMs) ||
        a.planMs < 0 ||
        (a.sourceMs !== null && (!Number.isFinite(a.sourceMs) || a.sourceMs < 0))
      )
        throw Error("Check order, times and method.")
    })
    return r
  })
  console.log(JSON.stringify(aggregate(records), null, 2))
} else
  console.log("Use npm run study -- allocate 8 or npm run study -- report private/a.json private/b.json")
