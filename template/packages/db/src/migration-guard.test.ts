import { describe, expect, test } from "bun:test"
import {
  ALLOW_FLAG,
  assertLocalOnly,
  assertMigrationAllowed,
  MigrationGuardError,
  targetOf,
  wranglerTarget,
} from "./migration-guard"

describe("migration guard", () => {
  test("defaults to the local database", () => {
    expect(targetOf(undefined)).toBe("local")
    expect(wranglerTarget("local")).toEqual(["--local"])
  })

  test("rejects a target that is not an environment name", () => {
    expect(() => targetOf("Prod!")).toThrow(MigrationGuardError)
  })

  test("only touches a remote database with the flag naming it", () => {
    expect(() => assertMigrationAllowed("production", () => undefined)).toThrow(
      MigrationGuardError
    )
    expect(() =>
      assertMigrationAllowed("production", (key) =>
        key === ALLOW_FLAG ? "production" : undefined
      )
    ).not.toThrow()
    expect(wranglerTarget("production")).toEqual([
      "--env",
      "production",
      "--remote",
    ])
  })

  test("never seeds nor resets a deployment", () => {
    expect(() => assertLocalOnly("production", "db:seed")).toThrow(
      MigrationGuardError
    )
    expect(() => assertLocalOnly("local", "db:seed")).not.toThrow()
  })
})
