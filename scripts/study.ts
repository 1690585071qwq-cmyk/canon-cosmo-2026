import { readFileSync, statSync } from "node:fs"
import { allocate } from "../src/study/tasks"
import { review } from "../src/study/reports"
const [command, ...args] = process.argv.slice(2)
if (command === "allocate") {
  const n = Number(args[0])
  if (!Number.isInteger(n) || n < 1 || n > 100) throw Error("Choose a sample size from 1 to 100.")
  console.log(allocate(n).join(" "))
} else if (command === "report" && args.length) {
  const input = args.map((file) => {
    if (statSync(file).size > 65536) throw Error("Use an original small JSON export.")
    try {
      return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""))
    } catch {
      throw Error("Invalid JSON. Review the original files.")
    }
  })
  console.log(JSON.stringify(review(input), null, 2))
} else
  console.log("Use npm run study -- allocate 8 or npm run study -- report private/a.json private/b.json")
