import { afterAll, describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import type { DatabaseConfig, LoadedConfig } from "../config"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "../test-utils"
import {
  assertLocalTarget,
  migrateCommand,
  runDatabaseCommand,
  targetEnv,
  writeDevEnv,
} from "./index"

afterAll(cleanupTempDirs)

const NEON_DATABASE: DatabaseConfig = {
  provider: "neon",
  seed: { command: ["bun", "prisma/seed.ts"], cwd: "apps/api" },
  neon: {
    production: {
      projectId: "little-river-1",
      projectName: "fabrikam",
      endpointId: "ep-prod-1",
    },
  },
}

const DEV_POOLED = "postgresql://u:p@ep-dev-1-pooler.c-8.aws.neon.tech/neondb"
const DEV_DIRECT = "postgresql://u:p@ep-dev-1.c-8.aws.neon.tech/neondb"

function project(
  database: DatabaseConfig,
  files: Record<string, string> = {}
): LoadedConfig {
  const root = writeTree(tempDir(), { "package.json": "{}", ...files })

  return {
    root,
    configPath: join(root, "rc.config.json"),
    config: {
      project: "fabrikam",
      prefix: "fab",
      account: "contoso",
      apps: { api: { path: "apps/api" } },
      infisical: { projectId: "22222222-2222-4222-8222-222222222222" },
      database,
    },
  }
}

function devNeonRunner() {
  return fakeRunner((command) => {
    const args = command.slice(1)

    if (args[0] === "projects") {
      return { stdout: JSON.stringify([{ id: "dev", name: "fabrikam-dev" }]) }
    }

    if (args[0] === "branches") {
      return {
        stdout: JSON.stringify([
          { name: "main", current_state: "ready", default: true },
          { name: "development", current_state: "archived" },
        ]),
      }
    }

    if (args[0] === "connection-string") {
      return { stdout: args.includes("--pooled") ? DEV_POOLED : DEV_DIRECT }
    }

    return undefined
  })
}

describe("writeDevEnv", () => {
  test("writes the development strings and keeps the other keys", () => {
    const loaded = project(NEON_DATABASE, {
      ".env.local": "BETTER_AUTH_SECRET=kept\nDATABASE_URL=stale\n",
    })
    const { runner } = devNeonRunner()

    const branch = writeDevEnv(loaded, { gitBranch: "main", runner })
    const env = readFileSync(join(loaded.root, ".env.local"), "utf8")

    expect(branch).toBe("development")
    expect(env).toContain("BETTER_AUTH_SECRET=kept")
    expect(env).toContain(`DATABASE_URL="${DEV_POOLED}"`)
    expect(env).toContain(`DATABASE_URL_UNPOOLED="${DEV_DIRECT}"`)
    expect(env).toContain('NEON_BRANCH="development"')
    expect(env).toContain('APP_ENV="local"')
  })
})

describe("writeDevEnv without an env file", () => {
  test("starts from .env.example", () => {
    const loaded = project(NEON_DATABASE, { ".env.example": "PORT=3000\n" })
    const { runner } = devNeonRunner()

    writeDevEnv(loaded, { gitBranch: "main", runner })

    expect(readFileSync(join(loaded.root, ".env.local"), "utf8")).toContain(
      "PORT=3000"
    )
  })
})

describe("targetEnv", () => {
  test("local reads the env file after the guard", () => {
    const loaded = project(NEON_DATABASE, {
      ".env.local": `APP_ENV=local\nDATABASE_URL=${DEV_POOLED}\nNEON_BRANCH=development\n`,
    })
    const { runner } = fakeRunner(() => undefined)

    expect(targetEnv(loaded, "local", runner)).toEqual({
      RC_DATABASE_TARGET: "local",
      APP_ENV: "local",
      DATABASE_URL: DEV_POOLED,
      DATABASE_URL_UNPOOLED: DEV_DIRECT,
    })
  })

  test("local refuses an env file that points at production", () => {
    const loaded = project(NEON_DATABASE, {
      ".env.local":
        "APP_ENV=local\nDATABASE_URL=postgresql://u:p@ep-prod-1.c-8.aws.neon.tech/db\n",
    })

    expect(() => assertLocalTarget(loaded)).toThrow("PRODUCTION")
  })

  test("production asks neonctl, never the env file", () => {
    const prod = "postgresql://u:p@ep-prod-1.c-8.aws.neon.tech/neondb"
    const loaded = project(NEON_DATABASE, {
      ".env.local": `APP_ENV=local\nDATABASE_URL=${DEV_POOLED}\n`,
    })
    const { runner } = fakeRunner(() => ({ stdout: prod }))

    expect(targetEnv(loaded, "production", runner)).toMatchObject({
      APP_ENV: "production",
      ENVIRONMENT: "production",
      DATABASE_URL: prod,
      RC_DATABASE_TARGET: "production",
    })
  })
})

describe("targetEnv with d1", () => {
  const D1_DATABASE: DatabaseConfig = {
    provider: "d1",
    d1: { app: "api", binding: "DB" },
  }
  const WRANGLER =
    '{ "account_id": "top", "env": { "production": { "name": "fab-api-prod", "account_id": "account-1" } } }'

  test("gives a production command the Cloudflare credentials of the D1 app", () => {
    const loaded = project(D1_DATABASE, { "apps/api/wrangler.jsonc": WRANGLER })
    const { runner } = fakeRunner(() => undefined)
    const accounts: (string | undefined)[] = []
    const auth = (accountId?: string) => {
      accounts.push(accountId)

      return { CLOUDFLARE_API_TOKEN: "shared" }
    }

    expect(targetEnv(loaded, "production", runner, auth)).toEqual({
      RC_DATABASE_TARGET: "production",
      CLOUDFLARE_API_TOKEN: "shared",
    })
    expect(accounts).toEqual(["account-1"])
    expect(targetEnv(loaded, "local", runner, auth)).toEqual({
      RC_DATABASE_TARGET: "local",
    })
    expect(accounts).toEqual(["account-1"])
  })
})

describe("migrateCommand", () => {
  test("defaults to prisma migrate deploy for neon", () => {
    expect(migrateCommand(project(NEON_DATABASE), "local")).toEqual({
      command: ["bun", "x", "prisma", "migrate", "deploy"],
      cwd: "packages/db",
    })
  })

  test("defaults to wrangler, local or remote, for d1", () => {
    const loaded = project({
      provider: "d1",
      d1: { app: "api", binding: "DB" },
    })

    expect(migrateCommand(loaded, "local").command).toContain("--local")
    expect(migrateCommand(loaded, "production")).toEqual({
      command: [
        "bun",
        "x",
        "wrangler",
        "d1",
        "migrations",
        "apply",
        "DB",
        "--remote",
        "--env",
        "production",
      ],
      cwd: "apps/api",
    })
  })
})

describe("runDatabaseCommand", () => {
  test("retries while the database wakes up", () => {
    const loaded = project(NEON_DATABASE)
    let calls = 0
    const { runner } = fakeRunner(() => {
      calls += 1

      return calls < 3
        ? { exitCode: 1, stderr: "Error: P1001: Can't reach database server" }
        : { stdout: "All migrations have been successfully applied." }
    })
    const output: string[] = []

    const exitCode = runDatabaseCommand(
      loaded,
      { command: ["prisma"] },
      {},
      runner,
      { sleep: () => undefined, write: (text) => output.push(text) }
    )

    expect(exitCode).toBe(0)
    expect(calls).toBe(3)
    expect(output.at(-1)).toContain("successfully applied")
  })

  test("does not retry any other failure", () => {
    const loaded = project(NEON_DATABASE)
    const { runner, calls } = fakeRunner(() => ({
      exitCode: 1,
      stderr: "P3009 migrate found failed migrations",
    }))

    expect(
      runDatabaseCommand(loaded, { command: ["prisma"] }, {}, runner, {
        sleep: () => undefined,
        write: () => undefined,
      })
    ).toBe(1)
    expect(calls).toHaveLength(1)
  })
})
