import { audit } from "./assess"
const report = audit()
console.log(JSON.stringify(report, null, 2))
if (report.total !== report.exact) process.exitCode = 1
