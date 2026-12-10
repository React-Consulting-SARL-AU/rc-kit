import { createHash } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import type { PrismaConfig } from "./config"

export const DEFAULT_PRISMA_DIR = "packages/db"
export const DEFAULT_PRISMA_SCHEMA = "prisma/schema.prisma"
export const DEFAULT_PRISMA_CLIENTS = [
  "src/generated/prisma",
  "src/generated/prisma-cloudflare",
]

const WHITESPACE_RUN_RE = /\s+/g
const INLINE_SCHEMA_RE = /"inlineSchema":\s*("(?:[^"\\]|\\.)*")/
const CLIENT_VERSION_RE = /"clientVersion":\s*"([^"]+)"/

export interface EmbeddedConfig {
  schema: string
  version: string
}

export interface FreshnessResult {
  ok: boolean
  message: string
}

export function normalizeSchema(source: string): string {
  return source
    .split("\n")
    .map((line) => line.trim().replace(WHITESPACE_RUN_RE, " "))
    .filter((line) => line.length > 0)
    .join("\n")
}

export function readEmbeddedConfig(classSource: string): EmbeddedConfig | null {
  const schema = classSource.match(INLINE_SCHEMA_RE)?.[1]
  const version = classSource.match(CLIENT_VERSION_RE)?.[1]

  if (!(schema && version)) {
    return null
  }

  return { schema: JSON.parse(schema) as string, version }
}

export function clientFailures(input: {
  client: string
  schemaPath: string
  schema: string
  embedded: EmbeddedConfig | null
  installedVersion: string | null
}): string[] {
  if (!input.embedded) {
    return [
      `${input.client} est absent ou illisible : le client Prisma commité n'est pas là.`,
    ]
  }

  const failures: string[] = []

  if (
    normalizeSchema(input.embedded.schema) !== normalizeSchema(input.schema)
  ) {
    failures.push(
      `${input.client} a été généré depuis un autre schéma que ${input.schemaPath}.`
    )
  }

  if (
    input.installedVersion &&
    input.embedded.version !== input.installedVersion
  ) {
    failures.push(
      `${input.client} a été généré par Prisma ${input.embedded.version}, mais ${input.installedVersion} est installé.`
    )
  }

  return failures
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex")
}

export function fingerprint(input: {
  schema: string
  generatorVersion: string
  clientVersion: string
}): string {
  return sha256(
    [
      `schema.prisma=${sha256(normalizeSchema(input.schema))}`,
      `prisma=${input.generatorVersion}`,
      `@prisma/client=${input.clientVersion}`,
    ].join("\n")
  )
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T
}

function declaredVersions(dir: string): {
  client: string
  generator: string
} {
  const manifest = readJson<{
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }>(join(dir, "package.json"))
  const client = manifest.dependencies?.["@prisma/client"]
  const generator = manifest.devDependencies?.prisma

  if (!(client && generator)) {
    throw new Error(
      `${join(dir, "package.json")} ne déclare ni \`prisma\` ni \`@prisma/client\`.`
    )
  }

  return { client, generator }
}

function installedClientVersion(root: string, dir: string): string | null {
  const found = [dir, root]
    .map((base) => join(base, "node_modules/@prisma/client/package.json"))
    .find((candidate) => existsSync(candidate))

  return found ? (readJson<{ version?: string }>(found).version ?? null) : null
}

export function checkPrismaClient(
  root: string,
  prisma: PrismaConfig | undefined,
  options: { write?: boolean } = {}
): FreshnessResult {
  const dir = join(root, prisma?.dir ?? DEFAULT_PRISMA_DIR)
  const dirLabel = prisma?.dir ?? DEFAULT_PRISMA_DIR
  const schemaLabel = `${dirLabel}/${prisma?.schema ?? DEFAULT_PRISMA_SCHEMA}`
  const schemaPath = join(dir, prisma?.schema ?? DEFAULT_PRISMA_SCHEMA)
  const schema = readFileSync(schemaPath, "utf8")
  const installedVersion = installedClientVersion(root, dir)
  const failures = (prisma?.clients ?? DEFAULT_PRISMA_CLIENTS).flatMap(
    (client) => {
      const classPath = join(dir, client, "internal/class.ts")

      return clientFailures({
        client: `${dirLabel}/${client}`,
        schemaPath: schemaLabel,
        schema,
        embedded: existsSync(classPath)
          ? readEmbeddedConfig(readFileSync(classPath, "utf8"))
          : null,
        installedVersion,
      })
    }
  )

  if (failures.length > 0) {
    return {
      ok: false,
      message: `Le client Prisma commité est périmé :\n${failures.map((line) => `- ${line}`).join("\n")}\n\nRégénère le client (\`prisma generate\`), puis commite-le${prisma?.stamp ? " avec le sceau (`rc check:prisma-client --write`)" : ""}.`,
    }
  }

  if (!prisma?.stamp) {
    if (options.write) {
      throw new Error("--write demande `prisma.stamp` dans rc.config.json.")
    }

    return {
      ok: true,
      message: "Le client Prisma commité correspond au schéma.",
    }
  }

  const versions = declaredVersions(dir)
  const current = fingerprint({
    schema,
    generatorVersion: versions.generator,
    clientVersion: versions.client,
  })
  const stampPath = join(dir, prisma.stamp)
  const stampLabel = `${dirLabel}/${prisma.stamp}`

  if (options.write) {
    writeFileSync(stampPath, `${current}\n`)

    return { ok: true, message: `Entrées Prisma scellées : ${current}` }
  }

  const stamped = existsSync(stampPath)
    ? readFileSync(stampPath, "utf8").trim()
    : null

  if (stamped !== current) {
    const detail = stamped
      ? `${stampLabel} enregistre ${stamped}, mais les entrées Prisma donnent maintenant ${current}.`
      : `${stampLabel} est absent.`

    return {
      ok: false,
      message: `Le client Prisma commité est périmé :\n- ${detail}\n\nRégénère le client (\`prisma generate\`), lance \`rc check:prisma-client --write\`, puis commite le client et le sceau.`,
    }
  }

  return { ok: true, message: "Le client Prisma correspond à ses entrées." }
}
