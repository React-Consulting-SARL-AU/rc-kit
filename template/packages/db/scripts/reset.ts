import {
  assertLocalOnly,
  targetOf,
  wranglerTarget,
} from "../src/migration-guard"
import { seed } from "./seed"
import { BINDING, fail, wrangler } from "./wrangler"

// D1 has no reset: drop every table, the migrations ledger included, then reapply.
const TABLES_SQL =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'"

interface TAnswer {
  results?: { name: string }[]
}

/** Children before parents: dropping a parent first leaves its children's keys pointing nowhere. */
export function dropStatement(tables: string[]): string {
  return [...tables]
    .reverse()
    .map((table) => `DROP TABLE IF EXISTS "${table}";`)
    .join(" ")
}

try {
  const target = targetOf(process.argv[2])
  const where = wranglerTarget(target)

  assertLocalOnly(target, "db:reset")

  const listed = wrangler(
    ["d1", "execute", BINDING, ...where, "--command", TABLES_SQL, "--json"],
    { capture: true }
  )
  const tables = (JSON.parse(listed) as TAnswer[]).flatMap((answer) =>
    (answer.results ?? []).map((row) => row.name)
  )

  if (tables.length > 0) {
    wrangler([
      "d1",
      "execute",
      BINDING,
      ...where,
      "--command",
      `PRAGMA defer_foreign_keys = ON; ${dropStatement(tables)}`,
    ])
  }

  wrangler(["d1", "migrations", "apply", BINDING, ...where])
  seed(target)
} catch (error) {
  fail(error)
}
