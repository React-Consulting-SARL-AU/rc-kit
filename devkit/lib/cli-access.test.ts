import { describe, expect, test } from "bun:test"

import {
  accessReader,
  cliAccessSources,
  PLATFORM_PROJECT_ID,
  platformTarget,
} from "./cli-access"

describe("accessReader", () => {
  test("prefers the environment, then each source in order, each read once", () => {
    const reads: string[] = []
    const source = (label: string, values: Record<string, string>) => ({
      label,
      read: () => {
        reads.push(label)

        return { ok: true as const, values }
      },
    })
    const access = accessReader(
      [
        source("partagé", { CLI_NPM_TOKEN: "from-platform" }),
        source("projet", {
          CLI_NPM_TOKEN: "from-project",
          CLI_EXPO_TOKEN: "from-project",
        }),
      ],
      { CLI_CLOUDFLARE_TOKEN: "from-env" }
    )

    expect(access("CLI_CLOUDFLARE_TOKEN")).toEqual({
      ok: true,
      value: "from-env",
    })
    expect(reads).toEqual([])
    expect(access("CLI_NPM_TOKEN")).toEqual({
      ok: true,
      value: "from-platform",
    })
    expect(access("CLI_EXPO_TOKEN")).toEqual({
      ok: true,
      value: "from-project",
    })
    expect(access("CLI_NPM_TOKEN")).toMatchObject({ value: "from-platform" })
    expect(reads).toEqual(["partagé", "projet"])
  })

  test("falls through an unreadable source and names every miss", () => {
    const access = accessReader(
      [
        { label: "partagé", read: () => ({ ok: false, reason: "403" }) },
        { label: "projet", read: () => ({ ok: true, values: {} }) },
      ],
      {}
    )

    expect(access("CLI_NPM_TOKEN")).toEqual({
      ok: false,
      reason:
        "CLI_NPM_TOKEN absent de l'environnement, partagé illisible : 403, absent de projet",
    })
  })
})

describe("platformTarget", () => {
  test("reads the shared project's prod environment, overridable", () => {
    expect(platformTarget({})).toEqual({
      projectId: PLATFORM_PROJECT_ID,
      environment: "prod",
    })
    expect(
      platformTarget({ INFISICAL_PLATFORM_PROJECT_ID: "other" }).projectId
    ).toBe("other")
  })
})

describe("cliAccessSources", () => {
  test("puts the shared project before the project, without a duplicate", () => {
    const count = (projectId: string) =>
      cliAccessSources({
        root: ".",
        project: { projectId, environment: "prod" },
        options: { env: {} },
      }).length

    expect(count("project-id")).toBe(2)
    expect(count(PLATFORM_PROJECT_ID)).toBe(1)
  })
})
