import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { parseJsonc } from "./jsonc"

interface Binding {
  binding?: string
}

export interface WranglerLevel {
  name?: string
  account_id?: string
  vars?: Record<string, unknown>
  secrets?: { required?: string[] }
  d1_databases?: (Binding & { database_name?: string; database_id?: string })[]
  r2_buckets?: (Binding & { bucket_name?: string })[]
  kv_namespaces?: (Binding & { id?: string })[]
  queues?: {
    producers?: (Binding & { queue?: string })[]
    consumers?: { queue?: string; dead_letter_queue?: string }[]
  }
  workflows?: (Binding & {
    name?: string
    class_name?: string
    script_name?: string
  })[]
  services?: (Binding & { service?: string; entrypoint?: string })[]
  ratelimits?: { name?: string; namespace_id?: string }[]
  unsafe?: { bindings?: { name?: string; type?: string }[] }
  durable_objects?: {
    bindings?: { name?: string; class_name?: string; script_name?: string }[]
  }
  send_email?: { name?: string }[]
  ai?: Binding
  assets?: Binding
  browser?: Binding
  images?: Binding
  version_metadata?: Binding
  hyperdrive?: (Binding & { id?: string })[]
  vectorize?: (Binding & { index_name?: string })[]
  analytics_engine_datasets?: (Binding & { dataset?: string })[]
  dispatch_namespaces?: (Binding & { namespace?: string })[]
  mtls_certificates?: Binding[]
  secrets_store_secrets?: Binding[]
  [key: string]: unknown
}

export interface WranglerConfig extends WranglerLevel {
  env?: Record<string, WranglerLevel>
}

export interface LevelRef {
  key: string | null
  label: string
  level: WranglerLevel
}

export type BindingKind =
  | "d1"
  | "r2"
  | "kv"
  | "queue"
  | "workflow"
  | "service"
  | "ratelimit"
  | "durable_object"
  | "send_email"
  | "ai"
  | "assets"
  | "browser"
  | "images"
  | "version_metadata"
  | "hyperdrive"
  | "vectorize"
  | "analytics_engine"
  | "dispatch_namespace"
  | "mtls_certificate"
  | "secrets_store"
  | "unsafe"

export interface BindingEntry {
  kind: BindingKind
  name: string
}

export const CONFIG_FILES = ["wrangler.jsonc", "wrangler.json"]

export function wranglerConfigPath(dir: string): string {
  const found = CONFIG_FILES.map((file) => join(dir, file)).find((path) =>
    existsSync(path)
  )

  if (!found) {
    throw new Error(`Aucun wrangler.jsonc dans ${dir}.`)
  }

  return found
}

export function readWranglerConfig(dir: string): WranglerConfig {
  return parseJsonc<WranglerConfig>(
    readFileSync(wranglerConfigPath(dir), "utf8")
  )
}

export function levelsOf(config: WranglerConfig): LevelRef[] {
  return [
    { key: null, label: "niveau haut", level: config },
    ...Object.entries(config.env ?? {}).map(([key, level]) => ({
      key,
      label: `env.${key}`,
      level,
    })),
  ]
}

function named<T extends Binding>(
  kind: BindingKind,
  entries: T[] | undefined
): BindingEntry[] {
  return (entries ?? [])
    .filter((entry) => typeof entry.binding === "string")
    .map((entry) => ({ kind, name: entry.binding as string }))
}

function single(kind: BindingKind, entry: Binding | undefined): BindingEntry[] {
  return entry?.binding ? [{ kind, name: entry.binding }] : []
}

function byName(
  kind: BindingKind,
  entries: { name?: string }[] | undefined
): BindingEntry[] {
  return (entries ?? [])
    .filter((entry) => typeof entry.name === "string")
    .map((entry) => ({ kind, name: entry.name as string }))
}

export function bindingsOf(level: WranglerLevel): BindingEntry[] {
  const unsafe = level.unsafe?.bindings ?? []

  return [
    ...named("d1", level.d1_databases),
    ...named("r2", level.r2_buckets),
    ...named("kv", level.kv_namespaces),
    ...named("queue", level.queues?.producers),
    ...named("workflow", level.workflows),
    ...named("service", level.services),
    ...byName("ratelimit", level.ratelimits),
    ...byName(
      "ratelimit",
      unsafe.filter((entry) => entry.type === "ratelimit")
    ),
    ...byName(
      "unsafe",
      unsafe.filter((entry) => entry.type !== "ratelimit")
    ),
    ...byName("durable_object", level.durable_objects?.bindings),
    ...byName("send_email", level.send_email),
    ...single("ai", level.ai),
    ...single("assets", level.assets),
    ...single("browser", level.browser),
    ...single("images", level.images),
    ...single("version_metadata", level.version_metadata),
    ...named("hyperdrive", level.hyperdrive),
    ...named("vectorize", level.vectorize),
    ...named("analytics_engine", level.analytics_engine_datasets),
    ...named("dispatch_namespace", level.dispatch_namespaces),
    ...named("mtls_certificate", level.mtls_certificates),
    ...named("secrets_store", level.secrets_store_secrets),
  ]
}

export interface Deployment {
  environment: string
  level: WranglerLevel
  name: string
  usesEnv: boolean
}

export function deploymentOf(
  config: WranglerConfig,
  environment: string,
  label = "wrangler.jsonc"
): Deployment {
  const level = config.env?.[environment]

  if (level) {
    if (!level.name) {
      throw new Error(`${label} : env.${environment} ne déclare pas de name.`)
    }

    return { environment, level, name: level.name, usesEnv: true }
  }

  if (!config.env && environment === "production" && config.name) {
    return { environment, level: config, name: config.name, usesEnv: false }
  }

  const known = Object.keys(config.env ?? {})

  throw new Error(
    `${label} : pas d'environnement « ${environment} »${known.length > 0 ? ` (environnements : ${known.join(", ")})` : ""}.`
  )
}

export function declaredAccountId(
  config: WranglerConfig,
  deployment: Deployment
): string | undefined {
  return deployment.level.account_id ?? config.account_id
}

export function accountIdOf(
  config: WranglerConfig,
  deployment: Deployment
): string {
  const accountId = declaredAccountId(config, deployment)

  if (!accountId) {
    throw new Error(`${deployment.name} : account_id absent du wrangler.jsonc.`)
  }

  return accountId
}

const PLACEHOLDER_ID_RE = /^[0-]+$/

export function isPlaceholderId(id: string | undefined): boolean {
  return PLACEHOLDER_ID_RE.test(id ?? "")
}

export function placeholderIds(level: WranglerLevel): string[] {
  const d1 = (level.d1_databases ?? [])
    .filter((database) => isPlaceholderId(database.database_id))
    .map(
      (database) => `D1 ${database.database_name ?? database.binding ?? "?"}`
    )
  const kv = (level.kv_namespaces ?? [])
    .filter((namespace) => isPlaceholderId(namespace.id))
    .map((namespace) => `KV ${namespace.binding ?? "?"}`)
  const hyperdrive = (level.hyperdrive ?? [])
    .filter((entry) => isPlaceholderId(entry.id))
    .map((entry) => `Hyperdrive ${entry.binding ?? "?"}`)

  return [...d1, ...kv, ...hyperdrive]
}

export function requiredSecrets(level: WranglerLevel): string[] {
  return level.secrets?.required ?? []
}
