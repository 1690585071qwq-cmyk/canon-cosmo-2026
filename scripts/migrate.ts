import { existsSync } from "node:fs"
import { database, schema } from "../src/store/postgres"
if (existsSync(".env.local")) process.loadEnvFile(".env.local")
const db = database()
try {
  await db.query(schema)
  console.log("Canon tables ready.")
} finally {
  await db.end()
}
