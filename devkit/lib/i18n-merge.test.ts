import { afterAll, describe, expect, test } from "bun:test"
import { readFileSync, utimesSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import type { I18nConfig } from "./config"
import { mergeCatalogs } from "./i18n-merge"
import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

const CONFIG: I18nConfig = {
  locales: ["en", "fr"],
  outputs: [
    { path: "src/web", exclude: ["api"] },
    { path: "src/server", include: ["emails", "api"] },
  ],
  extraSources: [{ directory: "kit/messages", namespace: "emails" }],
}

function project(): string {
  return writeTree(tempDir(), {
    "packages/i18n/messages/en/index.json": { common: { ok: "OK" } },
    "packages/i18n/messages/en/dashboard/index.json": { title: "Home" },
    "packages/i18n/messages/en/api/index.json": { error: "Failed" },
    "packages/i18n/messages/en/emails/index.json": { hello: "Hello" },
    "packages/i18n/messages/fr/index.json": { common: { ok: "OK" } },
    "packages/i18n/messages/fr/dashboard/index.json": { title: "Accueil" },
    "packages/i18n/messages/fr/api/index.json": { error: "Échec" },
    "packages/i18n/messages/fr/emails/index.json": { hello: "Bonjour" },
    "kit/messages/en.json": { bye: "Bye" },
    "kit/messages/fr.json": { bye: "Au revoir" },
  })
}

function read(root: string, file: string): unknown {
  return JSON.parse(readFileSync(join(root, file), "utf8"))
}

describe("mergeCatalogs", () => {
  test("merges the sources, the kit catalogs and splits the namespaces by output", async () => {
    const root = project()
    const result = await mergeCatalogs({ root, config: CONFIG })

    expect(result.written).toHaveLength(4)
    expect(read(root, "src/web/messages-fr.json")).toEqual({
      common: { ok: "OK" },
      dashboard: { title: "Accueil" },
      emails: { hello: "Bonjour", bye: "Au revoir" },
    })
    expect(
      Object.keys(read(root, "src/server/messages-en.json") as object)
    ).toEqual(["emails", "api"])
  })

  test("--check lists the outputs that differ and writes nothing", async () => {
    const root = project()
    const missing = await mergeCatalogs({ root, config: CONFIG, check: true })

    expect(missing.stale).toHaveLength(4)
    expect(missing.written).toEqual([])

    await mergeCatalogs({ root, config: CONFIG })
    writeFileSync(join(root, "src/web/messages-en.json"), "{}\n")

    expect(
      (await mergeCatalogs({ root, config: CONFIG, check: true })).stale
    ).toEqual(["src/web/messages-en.json"])
  })

  test("skips locales whose outputs are newer than every source unless forced", async () => {
    const root = project()

    await mergeCatalogs({ root, config: CONFIG })

    const later = new Date(Date.now() + 60_000)

    for (const file of [
      "src/web/messages-en.json",
      "src/web/messages-fr.json",
      "src/server/messages-en.json",
      "src/server/messages-fr.json",
    ]) {
      utimesSync(join(root, file), later, later)
    }

    expect((await mergeCatalogs({ root, config: CONFIG })).written).toEqual([])
    expect(
      (await mergeCatalogs({ root, config: CONFIG, force: true })).written
    ).toHaveLength(4)
  })

  test("merges kit catalogs at the root without a namespace", async () => {
    const root = project()

    await mergeCatalogs({
      root,
      config: {
        ...CONFIG,
        outputs: [{ path: "out" }],
        extraSources: [{ directory: "kit/messages" }],
      },
    })

    expect(read(root, "out/messages-en.json")).toMatchObject({ bye: "Bye" })
  })

  test("reads sources from i18n.messages", async () => {
    const root = writeTree(tempDir(), {
      "locales/en/index.json": { a: "A" },
    })

    await mergeCatalogs({
      root,
      config: {
        messages: "locales",
        locales: ["en"],
        outputs: [{ path: "out" }],
      },
    })

    expect(read(root, "out/messages-en.json")).toEqual({ a: "A" })
  })
})
