import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, symlinkSync } from "node:fs"
import { join } from "node:path"

import { type DoctorCheck, formatDoctor, runDoctor } from "./doctor"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

function workspace(overrides: Record<string, string | object> = {}): {
  root: string
  kitRoot: string
} {
  const parent = tempDir()
  const kitRoot = writeTree(join(parent, "_rc-kit"), {
    "rules/index.md": "# Règles\n",
  })
  const root = writeTree(join(parent, "demo"), {
    "package.json": { devDependencies: { "@rc/kit": "link:../_rc-kit" } },
    "rc.config.json": {
      project: "demo",
      kit: ">=0.3.0",
      prefix: "dmo",
      account: "react-consulting",
      apps: { admin: { path: "apps/admin" } },
      infisical: { projectId: "22222222-2222-4222-8222-222222222222" },
    },
    "CLAUDE.md": "@../_rc-kit/rules/index.md\n",
    ".gitattributes": "* text=auto eol=lf\n",
    ...overrides,
  })

  mkdirSync(join(root, "node_modules", "@rc"), { recursive: true })
  symlinkSync(kitRoot, join(root, "node_modules", "@rc", "kit"), "junction")

  return { root, kitRoot }
}

interface DoctorOverrides {
  kitVersion?: string
  behind?: string
  infisical?: boolean
  loggedIn?: boolean
}

function doctor(
  paths: { root: string; kitRoot: string },
  overrides: DoctorOverrides = {}
): Record<string, DoctorCheck> {
  const { runner } = fakeRunner((command) =>
    command[0] === "infisical"
      ? { exitCode: overrides.loggedIn === false ? 1 : 0 }
      : { stdout: `0\t${overrides.behind ?? "0"}\n` }
  )
  const checks = runDoctor({
    ...paths,
    kitVersion: overrides.kitVersion ?? "0.3.0",
    bunVersion: "1.4.4",
    runner,
    which: (command) =>
      command === "infisical" && overrides.infisical !== false
        ? "/usr/bin/infisical"
        : null,
  })

  return Object.fromEntries(checks.map((check) => [check.label, check]))
}

function failures(checks: Record<string, DoctorCheck>): string[] {
  return Object.values(checks)
    .filter((check) => check.status !== "ok")
    .map((check) => check.label)
}

describe("runDoctor", () => {
  test("passes a project next to its rc-kit clone", () => {
    expect(failures(doctor(workspace()))).toEqual([])
  })

  test("reports a stale clone, a machine-bound import and CRLF risk", () => {
    const paths = workspace({
      "CLAUDE.md": "@~/Projets/_rc-kit/rules/index.md\n",
      ".gitattributes": "*.png binary\n",
      "package.json": { devDependencies: { "@rc/kit": "file:../_rc-kit" } },
    })
    const checks = doctor(paths, {
      kitVersion: "0.2.0",
      behind: "3",
      infisical: false,
    })

    expect(failures(checks)).toEqual([
      "@rc/kit en link:../_rc-kit",
      "rc-kit >=0.3.0",
      "règles communes importées par un chemin relatif",
      ".gitattributes impose les fins de ligne LF",
      "CLI Infisical (infisical)",
      "rc-kit à jour avec GitHub",
    ])
    expect(checks["rc-kit à jour avec GitHub"]?.detail).toContain(
      "3 commit(s) de retard"
    )
  })

  test("warns with the install or login step when Infisical is not ready", () => {
    const missing = doctor(workspace(), { infisical: false })
    const signedOut = doctor(workspace(), { loggedIn: false })

    expect(missing["CLI Infisical (infisical)"]?.detail).toContain(
      "brew install infisical/get-cli/infisical"
    )
    expect(signedOut["CLI Infisical (infisical)"]?.detail).toContain(
      "infisical login"
    )
    expect(doctor(workspace())["CLI Infisical (infisical)"]?.status).toBe("ok")
  })

  test("formats one line per check", () => {
    expect(
      formatDoctor([
        { status: "ok", label: "Bun", detail: "1.4.4" },
        { status: "fail", label: "lien", detail: "bun install" },
      ])
    ).toBe("✓ Bun : 1.4.4\n✗ lien : bun install\n")
  })
})
