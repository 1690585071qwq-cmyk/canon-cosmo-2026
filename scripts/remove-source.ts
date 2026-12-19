import { config } from "./env"
import { database, Ledger } from "../src/store/postgres"
const id = process.argv[2]
if (!config.course.space || !/^\d{15,21}$/.test(id) || process.argv[3] !== "--confirm")
  throw Error("Supply the message ID and --confirm to remove the source in the configured course.")
try {
  await new Ledger(config.course).removeSource(id)
  console.log("Source removal completed.")
} finally {
  await database().end()
}
