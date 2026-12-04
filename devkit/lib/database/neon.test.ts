import { describe, expect, test } from "bun:test"

import type { NeonDatabaseConfig } from "../config"
import { fakeRunner } from "../test-utils"
import {
  devBranchForGitBranch,
  devProjectName,
  ensureDevBranch,
  localGuardErrors,
  NeonCli,
  neonEndpointId,
  productionConnection,
  resolveDevProject,
  slugifyBranch,
  waitForBranch,
} from "./neon"

const NEON: NeonDatabaseConfig = {
  production: {
    projectId: "little-river-1",
    projectName: "fabrikam",
    endpointId: "ep-prod-1",
  },
}

function neonRunner(
  respond: (
    args: string[]
  ) => { stdout?: string; exitCode?: number } | undefined
) {
  return fakeRunner((command) => respond(command.slice(1)))
}

describe("branch naming", () => {
  test("git main runs on development, any other branch on a feature branch", () => {
    expect(devBranchForGitBranch("main")).toEqual({
      branch: "development",
      disposable: false,
    })
    expect(devBranchForGitBranch("Feat/Admin Mail")).toEqual({
      branch: "feature/feat-admin-mail",
      disposable: true,
    })
  })

  test("refuses a branch with no usable characters", () => {
    expect(() => slugifyBranch("///")).toThrow()
  })

  test("the dev project defaults to <production>-dev", () => {
    expect(devProjectName(NEON)).toBe("fabrikam-dev")
    expect(devProjectName({ ...NEON, devProjectName: "other-dev" })).toBe(
      "other-dev"
    )
  })

  test("reads the compute id from pooled and direct strings", () => {
    expect(
      neonEndpointId("postgresql://u:p@ep-a-1-pooler.c-8.aws.neon.tech/db")
    ).toBe("ep-a-1")
    expect(neonEndpointId("postgresql://u:p@ep-a-1.c-8.aws.neon.tech/db")).toBe(
      "ep-a-1"
    )
    expect(neonEndpointId("postgresql://u:p@localhost/db")).toBeNull()
  })
})

describe("resolveDevProject", () => {
  test("finds the dev project by name", () => {
    const { runner } = neonRunner(() => ({
      stdout: JSON.stringify({
        projects: [
          { id: "prod", name: "fabrikam" },
          { id: "dev", name: "fabrikam-dev" },
        ],
      }),
    }))

    expect(resolveDevProject(new NeonCli(runner), NEON).id).toBe("dev")
  })

  test("refuses a dev project that is the production one", () => {
    const { runner } = neonRunner(() => ({
      stdout: JSON.stringify([{ id: "little-river-1", name: "fabrikam-dev" }]),
    }))

    expect(() => resolveDevProject(new NeonCli(runner), NEON)).toThrow(
      "production"
    )
  })
})

describe("ensureDevBranch", () => {
  test("creates development from the default branch, then the feature branch with an expiry", () => {
    const { runner, calls } = neonRunner((args) =>
      args[0] === "branches" && args[1] === "list"
        ? {
            stdout: JSON.stringify([
              { name: "main", current_state: "ready", default: true },
            ]),
          }
        : undefined
    )

    ensureDevBranch(
      new NeonCli(runner),
      "dev",
      { branch: "feature/x", disposable: true },
      { ttlDays: 14, now: () => 0, log: () => undefined }
    )

    const creates = calls
      .map((call) => call.command)
      .filter((command) => command[2] === "create")

    expect(creates[0]).toContain("development")
    expect(creates[0]).toContain("main")
    expect(creates[1]).toEqual(
      expect.arrayContaining([
        "feature/x",
        "development",
        "--expires-at",
        "1970-01-15T00:00:00.000Z",
      ])
    )
  })

  test("reuses existing branches", () => {
    const { runner, calls } = neonRunner(() => ({
      stdout: JSON.stringify([
        { name: "main", current_state: "ready", default: true },
        { name: "development", current_state: "archived" },
      ]),
    }))

    ensureDevBranch(
      new NeonCli(runner),
      "dev",
      { branch: "development", disposable: false },
      { log: () => undefined }
    )

    expect(calls.some((call) => call.command[2] === "create")).toBe(false)
  })
})

describe("waitForBranch", () => {
  test("accepts an archived branch without waiting", () => {
    const { runner } = neonRunner(() => ({
      stdout: JSON.stringify([
        { name: "development", current_state: "archived" },
      ]),
    }))
    let slept = 0

    waitForBranch(new NeonCli(runner), "dev", "development", {
      sleep: () => {
        slept += 1
      },
    })

    expect(slept).toBe(0)
  })

  test("polls while the branch initialises, then times out", () => {
    const { runner } = neonRunner(() => ({
      stdout: JSON.stringify([{ name: "feature/x", current_state: "init" }]),
    }))
    let clock = 0

    expect(() =>
      waitForBranch(new NeonCli(runner), "dev", "feature/x", {
        timeoutMs: 10,
        pollMs: 5,
        now: () => clock,
        sleep: (ms) => {
          clock += ms
        },
      })
    ).toThrow("Délai dépassé")
  })
})

describe("productionConnection", () => {
  test("returns the direct string of the production main branch", () => {
    const url = "postgresql://u:p@ep-prod-1.c-8.aws.neon.tech/neondb"
    const { runner, calls } = neonRunner(() => ({ stdout: url }))

    expect(productionConnection(new NeonCli(runner), NEON)).toBe(url)
    expect(calls[0]?.command).toEqual([
      "neonctl",
      "connection-string",
      "main",
      "--project-id",
      "little-river-1",
    ])
  })

  test("refuses a compute other than the declared one", () => {
    const { runner } = neonRunner(() => ({
      stdout: "postgresql://u:p@ep-other.c-8.aws.neon.tech/neondb",
    }))

    expect(() => productionConnection(new NeonCli(runner), NEON)).toThrow(
      "ep-prod-1"
    )
  })
})

describe("localGuardErrors", () => {
  const safe = new Map([
    ["APP_ENV", "local"],
    ["DATABASE_URL", "postgresql://u:p@ep-dev-pooler.c-8.aws.neon.tech/db"],
    ["NEON_BRANCH", "development"],
    ["NEON_PROJECT_ID", "dev"],
    ["NEON_PROJECT_NAME", "fabrikam-dev"],
  ])

  test("accepts a dev branch", () => {
    expect(localGuardErrors(safe, NEON)).toEqual([])
  })

  test("refuses production, the staging branch and a non-local env", () => {
    const env = new Map(safe)

    env.set("APP_ENV", "production")
    env.set("NEON_BRANCH", "main")
    env.set("NEON_PROJECT_ID", "little-river-1")
    env.set("DATABASE_URL", "postgresql://u:p@ep-prod-1.c-8.aws.neon.tech/db")

    expect(localGuardErrors(env, NEON)).toHaveLength(4)
  })
})
