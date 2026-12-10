import { afterAll, describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import type { PrismaConfig } from "./config"
import {
  checkPrismaClient,
  clientFailures,
  fingerprint,
  normalizeSchema,
  readEmbeddedConfig,
} from "./prisma-freshness"
import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

const SCHEMA = "model User {\n  id String @id\n}\n"

function classSource(schema: string, version: string): string {
  return `config = {"inlineSchema": ${JSON.stringify(schema)}, "clientVersion": "${version}"}`
}

function project(options: {
  schema?: string
  embedded?: string
  version?: string
  stamp?: string
}): string {
  const embedded = options.embedded ?? "model User {\n    id String @id\n}"
  const version = options.version ?? "7.10.1"

  return writeTree(tempDir(), {
    "packages/db/package.json": {
      dependencies: { "@prisma/client": "7.10.1" },
      devDependencies: { prisma: "7.10.1" },
    },
    "packages/db/prisma/schema.prisma": options.schema ?? SCHEMA,
    "packages/db/src/generated/prisma/internal/class.ts": classSource(
      embedded,
      version
    ),
    "packages/db/src/generated/prisma-cloudflare/internal/class.ts":
      classSource(embedded, version),
    "packages/db/node_modules/@prisma/client/package.json": {
      version: "7.10.1",
    },
    ...(options.stamp === undefined
      ? {}
      : { "packages/db/src/generated/.stamp": options.stamp }),
  })
}

const STAMPED: PrismaConfig = { stamp: "src/generated/.stamp" }

describe("client freshness", () => {
  test("ignores the re-indentation Prisma applies when embedding", () => {
    expect(normalizeSchema("model A {\n    id   String\n}")).toBe(
      normalizeSchema("model A {\n id String\n}")
    )
  })

  test("accepts a client generated from the same schema and version", () => {
    expect(
      clientFailures({
        client: "c",
        schemaPath: "s",
        schema: SCHEMA,
        embedded: readEmbeddedConfig(
          classSource("model User {\n    id String @id\n}", "7.10.1")
        ),
        installedVersion: "7.10.1",
      })
    ).toEqual([])
  })

  test("reports a different schema and a different Prisma version", () => {
    expect(
      clientFailures({
        client: "c",
        schemaPath: "s",
        schema: SCHEMA,
        embedded: readEmbeddedConfig(classSource("model Other {}", "7.9.0")),
        installedVersion: "7.10.1",
      })
    ).toHaveLength(2)
  })

  test("reports a client that is not there", () => {
    expect(
      clientFailures({
        client: "c",
        schemaPath: "s",
        schema: SCHEMA,
        embedded: null,
        installedVersion: null,
      })
    ).toHaveLength(1)
  })

  test("the fingerprint follows the schema and the versions, not its formatting", () => {
    const base = {
      schema: SCHEMA,
      generatorVersion: "7.10.1",
      clientVersion: "7.10.1",
    }

    expect(
      fingerprint({ ...base, schema: "model User {\n id   String @id\n}" })
    ).toBe(fingerprint(base))
    expect(fingerprint({ ...base, clientVersion: "7.11.0" })).not.toBe(
      fingerprint(base)
    )
  })
})

describe("checkPrismaClient", () => {
  test("passes a fresh client without a stamp", () => {
    expect(checkPrismaClient(project({}), undefined).ok).toBe(true)
  })

  test("fails a client generated from an older schema", () => {
    const result = checkPrismaClient(
      project({ schema: `${SCHEMA}model Post {\n  id String @id\n}\n` }),
      undefined
    )

    expect(result.ok).toBe(false)
    expect(result.message).toContain("a été généré depuis un autre schéma")
  })

  test("honours custom dir, schema and clients", () => {
    const root = writeTree(tempDir(), {
      "db/schema.prisma": SCHEMA,
      "db/gen/internal/class.ts": classSource(SCHEMA, "7.10.1"),
    })

    expect(
      checkPrismaClient(root, {
        dir: "db",
        schema: "schema.prisma",
        clients: ["gen"],
      }).ok
    ).toBe(true)
  })

  test("--write seals the inputs, then the stamp passes and goes stale with the schema", () => {
    const root = project({})

    expect(checkPrismaClient(root, STAMPED).message).toContain("est absent")
    expect(checkPrismaClient(root, STAMPED, { write: true }).ok).toBe(true)
    expect(
      readFileSync(join(root, "packages/db/src/generated/.stamp"), "utf8")
    ).toMatch(/^[0-9a-f]{64}\n$/)
    expect(checkPrismaClient(root, STAMPED).ok).toBe(true)

    writeTree(root, {
      "packages/db/prisma/schema.prisma": `${SCHEMA}\n// trailing note\nmodel A {\n  id String @id\n}\n`,
    })

    expect(checkPrismaClient(root, STAMPED).ok).toBe(false)
  })

  test("refuses --write without a stamp file configured", () => {
    expect(() =>
      checkPrismaClient(project({}), undefined, { write: true })
    ).toThrow("prisma.stamp")
  })
})
