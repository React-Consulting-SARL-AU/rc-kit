import { afterAll, describe, expect, test } from "bun:test"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import type { LoadedConfig } from "./config"
import { parseItemFields, readNote } from "./one-password"
import { syncDevSecrets } from "./op-sync"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

const NOTE = JSON.stringify({
  title: "fabrikam-motors",
  fields: [
    {
      id: "notesPlain",
      label: "notesPlain",
      purpose: "NOTES",
      value: "free text",
    },
    {
      label: "TURNSTILE_SECRET_KEY",
      type: "CONCEALED",
      value: "1x0000000000000000000000000000000AA",
    },
    {
      label: "PUBLIC_TURNSTILE_SITE_KEY",
      type: "STRING",
      value: "1x00000000000000000000AA",
    },
    { label: "WHATSAPP_ACCESS_TOKEN", type: "CONCEALED", value: "" },
    { label: "not a key", value: "ignored" },
    { label: "MULTILINE", value: "a\nb" },
  ],
})

function opRunner(note = NOTE) {
  return fakeRunner((command) => {
    if (command[1] === "--version") {
      return { stdout: "2.31.0" }
    }

    if (command.slice(1, 3).join(" ") === "item get") {
      return { stdout: note }
    }

    return { exitCode: 1 }
  })
}

describe("parseItemFields", () => {
  test("keeps one value per UPPER_SNAKE field, empty fields meaning unset", () => {
    expect(parseItemFields(NOTE)).toEqual({
      TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
      PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      MULTILINE: "a\nb",
    })
  })
})

describe("readNote", () => {
  test("asks op for the item of the vault, revealed, as JSON", () => {
    const { runner, calls } = opRunner()
    const result = readNote(
      { vault: "DEV - React Consulting", item: "fabrikam-motors" },
      runner
    )

    expect(result.ok).toBe(true)
    expect(calls[1]?.command).toEqual([
      "op",
      "item",
      "get",
      "fabrikam-motors",
      "--vault",
      "DEV - React Consulting",
      "--format",
      "json",
      "--reveal",
    ])
  })

  test("reports a missing CLI or a closed session instead of throwing", () => {
    const missing = fakeRunner(() => ({ exitCode: 127 }))
    const signedOut = fakeRunner((command) =>
      command[1] === "--version" ? {} : { exitCode: 1, stderr: "not signed in" }
    )

    expect(readNote({ vault: "v", item: "i" }, missing.runner)).toMatchObject({
      ok: false,
    })
    expect(readNote({ vault: "v", item: "i" }, signedOut.runner)).toMatchObject(
      {
        ok: false,
        reason: expect.stringContaining("not signed in"),
      }
    )
  })
})

function project(
  devEnvFiles: NonNullable<LoadedConfig["config"]["devEnvFiles"]>
): LoadedConfig {
  const root = writeTree(tempDir(), {
    "apps/admin/.dev.vars": "# local\nTURNSTILE_SECRET_KEY=old\nMINE=kept\n",
    "apps/web/package.json": "{}",
  })

  return {
    root,
    configPath: join(root, "rc.config.json"),
    config: {
      project: "fabrikam-motors",
      prefix: "adv",
      account: "react-consulting",
      apps: { admin: { path: "apps/admin" } },
      devEnvFiles,
    },
  }
}

describe("syncDevSecrets", () => {
  test("merges the note into each file, filtered, and generates machine secrets", () => {
    const loaded = project([
      {
        path: "apps/admin/.dev.vars",
        exclude: ["PUBLIC_*"],
        generate: ["BETTER_AUTH_SECRET"],
      },
      { path: "apps/web/.env", include: ["PUBLIC_*"] },
      { path: "apps/missing/.env" },
    ])
    const lines: string[] = []
    const results = syncDevSecrets({
      loaded,
      runner: opRunner().runner,
      env: {},
      log: (line) => lines.push(line),
      generateSecret: () => "generated",
    })

    expect(
      readFileSync(join(loaded.root, "apps/admin/.dev.vars"), "utf8")
    ).toBe(
      '# local\nTURNSTILE_SECRET_KEY="1x0000000000000000000000000000000AA"\nMINE=kept\nBETTER_AUTH_SECRET="generated"\n'
    )
    expect(readFileSync(join(loaded.root, "apps/web/.env"), "utf8")).toBe(
      'PUBLIC_TURNSTILE_SITE_KEY="1x00000000000000000000AA"\n'
    )
    expect(
      results.map((result) => [result.path, result.synced, result.generated])
    ).toEqual([
      ["apps/admin/.dev.vars", 1, 1],
      ["apps/web/.env", 1, 0],
    ])
    expect(lines.join("\n")).toContain("MULTILINE ignorée")
    expect(lines.join("\n")).toContain("apps/missing/.env ignoré")
  })

  test("never regenerates a machine secret that already has a value", () => {
    const loaded = project([
      { path: "apps/admin/.dev.vars", generate: ["MINE"] },
    ])

    syncDevSecrets({
      loaded,
      runner: opRunner().runner,
      env: {},
      log: () => {},
      generateSecret: () => "new",
    })

    expect(
      readFileSync(join(loaded.root, "apps/admin/.dev.vars"), "utf8")
    ).toContain("MINE=kept")
  })

  test("leaves the files alone without 1Password, but still generates", () => {
    const loaded = project([
      { path: "apps/admin/.dev.vars", generate: ["BETTER_AUTH_SECRET"] },
      { path: "apps/web/.env" },
    ])
    const lines: string[] = []

    syncDevSecrets({
      loaded,
      runner: fakeRunner(() => ({ exitCode: 127 })).runner,
      env: {},
      log: (line) => lines.push(line),
      generateSecret: () => "generated",
    })

    expect(
      readFileSync(join(loaded.root, "apps/admin/.dev.vars"), "utf8")
    ).toBe(
      '# local\nTURNSTILE_SECRET_KEY=old\nMINE=kept\nBETTER_AUTH_SECRET="generated"\n'
    )
    expect(() => readFileSync(join(loaded.root, "apps/web/.env"))).toThrow()
    expect(lines[0]).toContain("introuvable")
  })

  test("uses OP_VAULT and OP_ITEM_DEV", () => {
    const loaded = project([{ path: "apps/admin/.dev.vars" }])
    const { runner, calls } = opRunner()

    writeFileSync(join(loaded.root, "apps/admin/.dev.vars"), "")
    syncDevSecrets({
      loaded,
      runner,
      env: { OP_VAULT: "Perso", OP_ITEM_DEV: "mine" },
      log: () => {},
    })

    expect(calls[1]?.command.slice(3, 6)).toEqual(["mine", "--vault", "Perso"])
  })
})
