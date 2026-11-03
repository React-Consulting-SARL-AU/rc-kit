import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  assertLocalOnly,
  targetOf,
  wranglerTarget,
} from "../src/migration-guard"
import { demoSeedSql } from "../src/seed"
import { BINDING, fail, wrangler } from "./wrangler"

/** Through a file: a seed soon outgrows what a command line allows. */
function execute(target: string, sql: string): void {
  const directory = mkdtempSync(path.join(tmpdir(), "tpl-seed-"))
  const file = path.join(directory, "seed.sql")

  writeFileSync(file, sql)

  try {
    wrangler([
      "d1",
      "execute",
      BINDING,
      ...wranglerTarget(target),
      "--file",
      file,
    ])
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
}

export function seed(target: string): void {
  assertLocalOnly(target, "db:seed")
  execute(target, demoSeedSql())
}

if (import.meta.main) {
  try {
    seed(targetOf(process.argv[2]))
  } catch (error) {
    fail(error)
  }
}
