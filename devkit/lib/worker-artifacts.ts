import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs"
import path from "node:path"

import { parseEnvFile } from "./env-file"
import { unboundReactErrors } from "./unbound-identifier"

const MiB = 1024 * 1024

export const ARTIFACT_DIRS = [".output", "dist"]
export const CLOUDFLARE_UPLOAD_LIMIT = 64 * MiB
export const WORKER_BUNDLE_BUDGET = 48 * MiB
export const WORKER_ENTRY_BUDGET = 2 * MiB

const UPLOADED_MODULE_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".cjs",
  ".wasm",
  ".txt",
  ".html",
  ".sql",
  ".bin",
])
const JS_MODULE_EXTENSIONS = new Set([".js", ".mjs", ".cjs"])
const DEFAULT_ENTRIES = ["worker.js", "index.js"]
const PUBLIC_KEY_PREFIXES = ["VITE_", "PUBLIC_"]
const SENSITIVE_KEY_PATTERNS = [
  /SECRET/i,
  /TOKEN/i,
  /PASSWORD/i,
  /PRIVATE_KEY/i,
  /^DATABASE_URL/i,
  /^MIGRATE_DATABASE_URL/i,
  /^R2_ACCESS_KEY_ID$/i,
  /^R2_SECRET_ACCESS_KEY$/i,
  /^PGPASSWORD$/i,
]
const ENV_FILES = [
  ".env",
  ".env.local",
  ".env.production",
  ".env.production.local",
  ".env.development",
  ".env.development.local",
  ".env.test",
  ".env.test.local",
]
const MIN_SECRET_LENGTH = 8

export interface ArtifactScan {
  findings: { file: string; key: string }[]
  sizeErrors: string[]
  sourceMapErrors: string[]
  reactErrors: string[]
  summaries: string[]
}

export interface WorkerOutput {
  dir: string
  entry: string
}

function isSensitiveKey(key: string): boolean {
  if (PUBLIC_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
    return false
  }

  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key))
}

function isUsableSecret(
  key: string,
  value: string | undefined
): value is string {
  return (
    Boolean(value) &&
    isSensitiveKey(key) &&
    (value?.length ?? 0) >= MIN_SECRET_LENGTH
  )
}

export function collectSensitiveValues(
  cwd: string,
  env: Record<string, string | undefined>
): Map<string, string> {
  const values = new Map<string, string>()

  for (const [key, value] of Object.entries(env)) {
    if (isUsableSecret(key, value)) {
      values.set(key, value)
    }
  }

  for (const file of ENV_FILES) {
    const filePath = path.resolve(cwd, file)

    if (!existsSync(filePath)) {
      continue
    }

    for (const [key, value] of parseEnvFile(readFileSync(filePath, "utf8"))) {
      if (isUsableSecret(key, value)) {
        values.set(key, value)
      }
    }
  }

  return values
}

function isMissing(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "ENOENT"
  )
}

export function artifactFiles(dir: string): string[] {
  if (!existsSync(dir)) {
    return []
  }

  const files: string[] = []

  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry)
    let stats: ReturnType<typeof lstatSync>

    try {
      stats = lstatSync(fullPath)
    } catch (error) {
      if (isMissing(error)) {
        continue
      }

      throw error
    }

    if (stats.isSymbolicLink()) {
      continue
    }

    if (stats.isDirectory()) {
      files.push(...artifactFiles(fullPath))
    } else if (stats.isFile()) {
      files.push(fullPath)
    }
  }

  return files
}

function formatMiB(bytes: number): string {
  return `${(bytes / MiB).toFixed(2)} MiB`
}

function entryFromConfig(dir: string): string | null {
  const configPath = path.join(dir, "wrangler.json")

  if (!existsSync(configPath)) {
    return null
  }

  const { main } = JSON.parse(readFileSync(configPath, "utf8")) as {
    main?: string
  }

  return path.join(dir, main ?? "index.js")
}

function entryFromDefaults(dir: string): string | null {
  return (
    DEFAULT_ENTRIES.map((name) => path.join(dir, name)).find((file) =>
      existsSync(file)
    ) ?? null
  )
}

export function workerOutputDirs(
  cwd: string,
  artifactDirs: readonly string[] = ARTIFACT_DIRS
): WorkerOutput[] {
  return artifactDirs
    .map((dir) => path.resolve(cwd, dir))
    .filter((dir) => existsSync(dir))
    .flatMap((root) => {
      const nested = readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => path.join(root, entry.name))
        .flatMap((dir) => {
          const entry = entryFromConfig(dir)

          return entry ? [{ dir, entry }] : []
        })

      if (nested.length > 0) {
        return nested
      }

      const entry = entryFromConfig(root) ?? entryFromDefaults(root)

      return entry ? [{ dir: root, entry }] : []
    })
}

function bundleSizes(outputs: WorkerOutput[]): {
  errors: string[]
  summaries: string[]
} {
  const errors: string[] = []
  const summaries: string[] = []

  for (const { dir, entry } of outputs) {
    const modules = artifactFiles(dir).filter((file) =>
      UPLOADED_MODULE_EXTENSIONS.has(path.extname(file))
    )
    const total = modules.reduce((sum, file) => sum + statSync(file).size, 0)
    const entrySize = existsSync(entry) ? statSync(entry).size : 0

    if (entrySize > WORKER_ENTRY_BUDGET) {
      errors.push(
        `${entry} pèse ${formatMiB(entrySize)}, au-delà du budget d'entrée de ${formatMiB(WORKER_ENTRY_BUDGET)} (l'entrée est analysée dans la limite de démarrage de 1 s du Worker)`
      )
    }

    if (total > WORKER_BUNDLE_BUDGET) {
      errors.push(
        `${dir} envoie ${formatMiB(total)} en ${modules.length} modules, au-delà du budget de ${formatMiB(WORKER_BUNDLE_BUDGET)} (Cloudflare refuse un Worker de plus de ${formatMiB(CLOUDFLARE_UPLOAD_LIMIT)} non compressé)`
      )
    } else {
      summaries.push(
        `Bundle Worker ${dir} : ${formatMiB(total)} non compressé en ${modules.length} modules (entrée ${formatMiB(entrySize)}, limite ${formatMiB(CLOUDFLARE_UPLOAD_LIMIT)})`
      )
    }
  }

  return { errors, summaries }
}

function publicSourceMaps(cwd: string, artifactDirs: readonly string[]) {
  return artifactDirs
    .map((dir) => path.resolve(cwd, dir, "client"))
    .filter((dir) => existsSync(dir))
    .flatMap(artifactFiles)
    .filter((file) => file.endsWith(".map"))
    .map((file) => `${file} serait servi publiquement et exposerait le source`)
}

function unboundReact(outputs: WorkerOutput[]): string[] {
  const modules = outputs.flatMap(({ dir }) =>
    artifactFiles(dir).filter((file) =>
      JS_MODULE_EXTENSIONS.has(path.extname(file))
    )
  )

  return unboundReactErrors(modules)
}

export function scanArtifacts(
  cwd: string,
  env: Record<string, string | undefined> = process.env,
  artifactDirs: readonly string[] = ARTIFACT_DIRS
): ArtifactScan {
  const secrets = collectSensitiveValues(cwd, env)
  const findings: ArtifactScan["findings"] = []

  for (const file of artifactDirs.flatMap((dir) =>
    artifactFiles(path.resolve(cwd, dir))
  )) {
    const content = readFileSync(file)

    for (const [key, value] of secrets) {
      if (content.includes(Buffer.from(value))) {
        findings.push({ file, key })
      }
    }
  }

  const outputs = workerOutputDirs(cwd, artifactDirs)
  const size = bundleSizes(outputs)

  return {
    findings,
    sizeErrors: size.errors,
    sourceMapErrors: publicSourceMaps(cwd, artifactDirs),
    reactErrors: unboundReact(outputs),
    summaries: size.summaries,
  }
}

export function artifactErrors(scan: ArtifactScan): string[] {
  return [
    ...scan.findings.map(
      (finding) =>
        `l'artefact contient la valeur sensible de ${finding.key} : ${finding.file}`
    ),
    ...scan.sizeErrors.map((error) => `artefact trop lourd : ${error}`),
    ...scan.sourceMapErrors.map((error) => `source map exposée : ${error}`),
    ...scan.reactErrors.map(
      (error) => `le Worker lèverait « React is not defined » : ${error}`
    ),
  ]
}

export function workerModules(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => JS_MODULE_EXTENSIONS.has(path.extname(file)))
}
