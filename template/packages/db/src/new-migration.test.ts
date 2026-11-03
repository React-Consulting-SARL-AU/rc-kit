import { describe, expect, test } from "bun:test"
import { forD1, nextFileName } from "../scripts/new-migration"

describe("new migration", () => {
  test("numbers the next file after the highest one", () => {
    expect(nextFileName(["0001_init.sql", "0002_x.sql"], "add-notes")).toBe(
      "0003_add_notes.sql"
    )
  })

  test("drops the foreign key pragmas D1 refuses", () => {
    const script = "PRAGMA foreign_keys=OFF;\nCREATE TABLE a (id TEXT);\n"

    expect(forD1(script)).toBe("CREATE TABLE a (id TEXT);\n")
  })
})
