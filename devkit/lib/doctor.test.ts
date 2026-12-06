import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, rmSync, symlinkSync } from "node:fs"
import { join } from "node:path"

import { type DoctorCheck, formatDoctor, runDoctor } from "./doctor"
import { installedKitDir } from "./kit-package"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

function workspace(overrides: Record<string, string | object> = {}): string {
  return writeTree(tempDir(), {
    "package.json": {
      devDependencies: { "@react-consulting/rc-kit": "^0.13.0" },
    },
    "node_modules/@react-consulting/rc-kit/package.json": { version: "0.13.0" },
    "node_modules/@react-consulting/rc-kit/rules/index.md": "# Règles\n",
    "rc.config.json": {
      project: "demo",
      kit: ">=0.13.0",
      prefix: "dmo",
      account: "demo",
      apps: { admin: { path: "apps/admin" } },
      infisical: { projectId: "22222222-2222-4222-8222-222222222222" },
    },
    "CLAUDE.md": "@node_modules/@react-consulting/rc-kit/rules/index.md\n",
    ".gitattributes": "* text=auto eol=lf\n",
    ...overrides,
  })
}

interface DoctorOverrides {
  kitVersion?: string
  infisical?: boolean
  loggedIn?: boolean
}

function doctor(
  root: string,
  overrides: DoctorOverrides = {}
): Record<string, DoctorCheck> {
  const { runner } = fakeRunner(() => ({
    exitCode: overrides.loggedIn === false ? 1 : 0,
  }))
  const checks = runDoctor({
    root,
    kitVersion: overrides.kitVersion ?? "0.13.0",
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
  test("passes a project that installs the published kit", () => {
    expect(failures(doctor(workspace()))).toEqual([])
  })

  test("reports a legacy or local dependency, an old version and CRLF risk", () => {
    const root = workspace({
      "CLAUDE.md": "@~/code/kit/rules/index.md\n",
      ".gitattributes": "*.png binary\n",
      "package.json": {
        devDependencies: {
          "@rc/kit": "link:../_rc-kit",
          "@react-consulting/rc-kit": "link:../kit",
        },
      },
    })
    const checks = doctor(root, { kitVersion: "0.12.0", infisical: false })

    expect(failures(checks)).toEqual([
      "pas d'ancienne dépendance @rc/kit",
      "@react-consulting/rc-kit dans les devDependencies",
      "@react-consulting/rc-kit >=0.13.0",
      "règles communes importées depuis le paquet",
      ".gitattributes impose les fins de ligne LF",
      "CLI Infisical (infisical)",
    ])
    expect(
      checks["@react-consulting/rc-kit dans les devDependencies"]?.detail
    ).toContain("bun link")
  })

  test("asks for bun install when the kit is missing from node_modules", () => {
    const root = workspace()

    rmSync(join(root, "node_modules"), { recursive: true })

    expect(doctor(root)["@react-consulting/rc-kit installé"]?.detail).toContain(
      "bun install"
    )
  })

  test("warns while the kit is linked to a local clone", () => {
    const root = workspace()
    const clone = writeTree(tempDir(), {
      "package.json": { version: "0.13.0" },
      "rules/index.md": "# Règles\n",
    })

    rmSync(installedKitDir(root), { recursive: true })
    mkdirSync(join(installedKitDir(root), ".."), { recursive: true })
    symlinkSync(clone, installedKitDir(root), "junction")

    const check = doctor(root)["@react-consulting/rc-kit installé"]

    expect(check?.status).toBe("warn")
    expect(check?.detail).toContain("bun link")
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
