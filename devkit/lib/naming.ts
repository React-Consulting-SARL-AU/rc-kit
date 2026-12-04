import type { LevelRef, WranglerConfig, WranglerLevel } from "./wrangler"
import { bindingsOf, levelsOf } from "./wrangler"

export const ACCOUNTS = ["react-consulting", "paperlessia"] as const

export type Account = (typeof ACCOUNTS)[number]

export const WORKER_ROLES = [
  "web",
  "admin",
  "app",
  "api",
  "site",
  "jobs",
  "mail",
  "realtime",
  "pos",
  "studio",
] as const

export const ENVIRONMENTS = ["local", "dev", "staging", "prod"] as const

export type Environment = (typeof ENVIRONMENTS)[number]

export type ResourceKind =
  | "d1"
  | "kv"
  | "r2"
  | "queue"
  | "workflow"
  | "hyperdrive"
  | "vectorize"
  | "ai_gateway"

interface ResourceRule {
  token: string
  usage: "none" | "optional" | "required"
  synonyms: string[]
  label: string
}

const RESOURCE_RULES: Record<ResourceKind, ResourceRule> = {
  d1: {
    token: "d1",
    usage: "optional",
    synonyms: ["d1", "db", "database"],
    label: "D1",
  },
  kv: { token: "kv", usage: "optional", synonyms: ["kv"], label: "KV" },
  r2: {
    token: "",
    usage: "required",
    synonyms: ["r2", "bucket"],
    label: "R2",
  },
  queue: {
    token: "queue",
    usage: "required",
    synonyms: ["queue", "q"],
    label: "Queue",
  },
  workflow: {
    token: "wf",
    usage: "required",
    synonyms: ["wf", "workflow"],
    label: "Workflow",
  },
  hyperdrive: {
    token: "hyperdrive",
    usage: "optional",
    synonyms: ["hyperdrive"],
    label: "Hyperdrive",
  },
  vectorize: {
    token: "vec",
    usage: "required",
    synonyms: ["vec", "vectorize", "index"],
    label: "Vectorize",
  },
  ai_gateway: {
    token: "ai-gateway",
    usage: "none",
    synonyms: ["ai", "gateway"],
    label: "AI Gateway",
  },
}

const PREFIX_RE = /^[a-z]{3}$/
const UPPER_SNAKE_RE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/
const PASCAL_CASE_RE = /^[A-Z][A-Za-z0-9]*$/
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const KV_ID_RE = /^[0-9a-f]{32}$/i
const USAGE = "[a-z0-9]+(?:-[a-z0-9]+)*"
const GATEWAY_VAR_RE = /(?:^|_)GATEWAY(?:_ID|_NAME)?$/
const BUCKET_VAR_RE = /_BUCKET(?:_NAME)?$/
const ENV_WORDS = new Set([
  "local",
  "dev",
  "staging",
  "prod",
  "production",
  "preview",
])
const ACCOUNT_ID_RE = /^[0-9a-f]{32}$/

export function isAccount(value: unknown): value is Account {
  return (
    typeof value === "string" && (ACCOUNTS as readonly string[]).includes(value)
  )
}

export function isAccountId(value: string): boolean {
  return ACCOUNT_ID_RE.test(value)
}

export function isValidPrefix(value: string): boolean {
  return PREFIX_RE.test(value)
}

export function isWorkerRole(value: string): boolean {
  return (WORKER_ROLES as readonly string[]).includes(value)
}

export function isUpperSnake(value: string): boolean {
  return UPPER_SNAKE_RE.test(value)
}

export function environmentOfKey(key: string | null): Environment | null {
  if (key === null) {
    return "local"
  }

  if (key === "production") {
    return "prod"
  }

  if (key === "staging" || key === "dev") {
    return key
  }

  return null
}

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function envAlternation(envs: readonly string[]): string {
  return `(?:${envs.map(escape).join("|")})`
}

function resourceHead(rule: ResourceRule, prefix: string): string {
  return rule.token ? `${prefix}-${rule.token}` : prefix
}

export function resourcePattern(
  kind: ResourceKind,
  prefix: string,
  envs: readonly string[]
): RegExp {
  const rule = RESOURCE_RULES[kind]
  const head = escape(resourceHead(rule, prefix))
  const bannedLead = rule.token ? "" : `(?!(?:${rule.synonyms.join("|")})-)`
  const usage =
    rule.usage === "none"
      ? ""
      : rule.usage === "optional"
        ? `(?:-${USAGE})?`
        : `-${bannedLead}${USAGE}`

  return new RegExp(`^${head}${usage}-${envAlternation(envs)}$`)
}

export function workerPattern(prefix: string, envs: readonly string[]): RegExp {
  return new RegExp(
    `^${escape(prefix)}-${envAlternation(WORKER_ROLES)}-${envAlternation(envs)}$`
  )
}

export function expectedWorkerName(
  prefix: string,
  role: string,
  env: string
): string {
  return `${prefix}-${role}-${env}`
}

export function resourceForm(
  kind: ResourceKind,
  prefix: string,
  env: string
): string {
  const rule = RESOURCE_RULES[kind]
  const usage =
    rule.usage === "none"
      ? ""
      : rule.usage === "optional"
        ? "[-<usage>]"
        : "-<usage>"

  return `${resourceHead(rule, prefix)}${usage}-${env}`
}

export function suggestResourceName(
  kind: ResourceKind,
  value: string,
  context: { prefix: string; env: string; project?: string }
): string {
  const rule = RESOURCE_RULES[kind]
  const head = resourceHead(rule, context.prefix)

  if (rule.usage === "none") {
    return `${head}-${context.env}`
  }

  const leadingNoise = new Set([
    context.prefix,
    ...(context.project?.split("-") ?? []),
    ...rule.synonyms,
    ...WORKER_ROLES,
  ])
  const words = value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token && !ENV_WORDS.has(token))
  const foreignPrefix = words.length > 1 && PREFIX_RE.test(words[0] ?? "")
  const tokens = foreignPrefix ? words.slice(1) : words
  const firstUsage = tokens.findIndex((token) => !leadingNoise.has(token))
  const usage = (firstUsage === -1 ? [] : tokens.slice(firstUsage))
    .filter((token) => !rule.synonyms.includes(token))
    .join("-")

  if (usage) {
    return `${head}-${usage}-${context.env}`
  }

  return rule.usage === "optional"
    ? `${head}-${context.env}`
    : `${head}-<usage>-${context.env}`
}

export interface NamingOptions {
  prefix: string
  accountId?: string
  role: string
  project?: string
  legacy?: readonly string[]
  externalWorkers?: readonly string[]
  clients?: Readonly<Record<string, string>>
  file?: string
}

export interface NamingViolation {
  file: string
  level: string
  subject: string
  value: string
  message: string
  suggestion?: string
}

export interface NamingResult {
  violations: NamingViolation[]
  tolerated: NamingViolation[]
}

interface LevelContext {
  ref: LevelRef
  prefix: string
  env: Environment
  referenceEnvs: readonly string[]
}

function singleLevelEnvironment(name: string | undefined): Environment {
  const suffix = name?.split("-").at(-1)

  return ENVIRONMENTS.find((env) => env === suffix) ?? "prod"
}

function clientPrefix(
  key: string,
  level: WranglerLevel,
  options: NamingOptions
): string | null {
  const declared = options.clients?.[key]

  if (declared) {
    return declared
  }

  const inferred = level.name?.match(/^([a-z]{3})-/)?.[1]

  return inferred && inferred !== options.prefix ? inferred : null
}

class Collector {
  readonly violations: NamingViolation[] = []

  constructor(private readonly file: string) {}

  add(
    level: string,
    subject: string,
    value: string,
    message: string,
    suggestion?: string
  ): void {
    this.violations.push({
      file: this.file,
      level,
      subject,
      value,
      message,
      ...(suggestion ? { suggestion } : {}),
    })
  }
}

function checkResource(
  collector: Collector,
  context: LevelContext,
  kind: ResourceKind,
  subject: string,
  value: string | undefined,
  options: NamingOptions,
  envs: readonly string[] = [context.env]
): void {
  if (!value || resourcePattern(kind, context.prefix, envs).test(value)) {
    return
  }

  collector.add(
    context.ref.label,
    subject,
    value,
    `${subject} « ${value} » ne suit pas ${resourceForm(kind, context.prefix, envs.length === 1 ? context.env : "<env>")}`,
    suggestResourceName(kind, value, {
      prefix: context.prefix,
      env: context.env,
      project: options.project,
    })
  )
}

function checkWorkerReference(
  collector: Collector,
  context: LevelContext,
  subject: string,
  value: string | undefined
): void {
  if (!value || workerPattern(context.prefix, [context.env]).test(value)) {
    return
  }

  collector.add(
    context.ref.label,
    subject,
    value,
    `${subject} « ${value} » doit viser un Worker ${context.prefix}-<rôle>-${context.env} du même environnement`
  )
}

function checkBindingName(
  collector: Collector,
  context: LevelContext,
  subject: string,
  name: string,
  suffix?: string
): void {
  if (!isUpperSnake(name)) {
    collector.add(
      context.ref.label,
      subject,
      name,
      `${subject} « ${name} » doit être en UPPER_SNAKE_CASE`,
      name
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/[^A-Za-z0-9]+/g, "_")
        .toUpperCase()
    )
    return
  }

  if (suffix && !name.endsWith(suffix)) {
    const stem = name.replace(
      /_(RATE_LIMIT|RATELIMIT|LIMITER|LIMIT|WORKFLOW|WF|QUEUE|Q)$/,
      ""
    )

    collector.add(
      context.ref.label,
      subject,
      name,
      `${subject} « ${name} » doit finir par ${suffix}`,
      `${stem}${suffix}`
    )
  }
}

function checkWorkerName(
  collector: Collector,
  context: LevelContext,
  options: NamingOptions
): void {
  const { level, label, key } = context.ref

  if (!level.name) {
    collector.add(
      label,
      "Worker",
      "",
      key === null
        ? "le niveau haut ne déclare pas de name"
        : `env.${key} ne déclare pas de name (Wrangler en déduirait un nom hors convention)`,
      expectedWorkerName(context.prefix, options.role, context.env)
    )
    return
  }

  const expected = expectedWorkerName(context.prefix, options.role, context.env)

  if (level.name !== expected) {
    collector.add(
      label,
      "Worker",
      level.name,
      `Worker « ${level.name} » : attendu ${expected} (<pfx>-<rôle>-<env>)`,
      expected
    )
  }
}

function checkAccount(
  collector: Collector,
  context: LevelContext,
  options: NamingOptions
): void {
  const expected = options.accountId
  const actual = context.ref.level.account_id

  if (context.ref.key === null && !actual) {
    collector.add(
      context.ref.label,
      "account_id",
      "",
      "account_id absent : chaque wrangler.jsonc déclare le compte Cloudflare du projet",
      expected
    )
    return
  }

  if (!actual) {
    return
  }

  if (!isAccountId(actual)) {
    collector.add(
      context.ref.label,
      "account_id",
      actual,
      `account_id « ${actual} » : 32 caractères hexadécimaux attendus`
    )
    return
  }

  if (expected && actual !== expected) {
    collector.add(
      context.ref.label,
      "account_id",
      actual,
      `account_id « ${actual} » diffère de celui des autres Workers du projet`,
      expected
    )
  }
}

function checkVars(
  collector: Collector,
  context: LevelContext,
  options: NamingOptions
): void {
  for (const [key, value] of Object.entries(context.ref.level.vars ?? {})) {
    checkBindingName(collector, context, "var", key)

    if (
      typeof value !== "string" ||
      value.trim() === "" ||
      value.includes("/")
    ) {
      continue
    }

    if (GATEWAY_VAR_RE.test(key)) {
      checkResource(
        collector,
        context,
        "ai_gateway",
        `AI Gateway (${key})`,
        value,
        options,
        context.referenceEnvs
      )
    } else if (BUCKET_VAR_RE.test(key)) {
      checkResource(
        collector,
        context,
        "r2",
        `R2 (${key})`,
        value,
        options,
        context.referenceEnvs
      )
    }
  }

  for (const secret of context.ref.level.secrets?.required ?? []) {
    checkBindingName(collector, context, "secret", secret)
  }
}

function checkResources(
  collector: Collector,
  context: LevelContext,
  options: NamingOptions
): void {
  const { level } = context.ref
  const isLocal = context.env === "local"

  for (const database of level.d1_databases ?? []) {
    checkResource(
      collector,
      context,
      "d1",
      "D1 database_name",
      database.database_name,
      options
    )

    if (
      isLocal &&
      database.database_id &&
      !UUID_RE.test(database.database_id)
    ) {
      checkResource(
        collector,
        context,
        "d1",
        "D1 database_id local",
        database.database_id,
        options
      )
    }
  }

  for (const bucket of level.r2_buckets ?? []) {
    checkResource(
      collector,
      context,
      "r2",
      "R2 bucket_name",
      bucket.bucket_name,
      options
    )
  }

  for (const namespace of level.kv_namespaces ?? []) {
    if (namespace.id && !KV_ID_RE.test(namespace.id)) {
      checkResource(
        collector,
        context,
        "kv",
        "KV id local",
        namespace.id,
        options
      )
    }
  }

  for (const producer of level.queues?.producers ?? []) {
    checkResource(collector, context, "queue", "Queue", producer.queue, options)
  }

  for (const consumer of level.queues?.consumers ?? []) {
    checkResource(
      collector,
      context,
      "queue",
      "Queue (consumer)",
      consumer.queue,
      options
    )
    checkResource(
      collector,
      context,
      "queue",
      "Queue (dead_letter_queue)",
      consumer.dead_letter_queue,
      options
    )
  }

  for (const workflow of level.workflows ?? []) {
    checkResource(
      collector,
      context,
      "workflow",
      "Workflow",
      workflow.name,
      options
    )
    checkWorkerReference(
      collector,
      context,
      "Workflow script_name",
      workflow.script_name
    )

    if (workflow.class_name && !PASCAL_CASE_RE.test(workflow.class_name)) {
      collector.add(
        context.ref.label,
        "classe de Workflow",
        workflow.class_name,
        `classe « ${workflow.class_name} » : PascalCase attendu`
      )
    }
  }

  for (const index of level.vectorize ?? []) {
    checkResource(
      collector,
      context,
      "vectorize",
      "Vectorize index_name",
      index.index_name,
      options
    )
  }

  for (const service of level.services ?? []) {
    if (service.service && options.externalWorkers?.includes(service.service)) {
      continue
    }

    checkWorkerReference(
      collector,
      context,
      "binding de service",
      service.service
    )
  }

  for (const object of level.durable_objects?.bindings ?? []) {
    checkWorkerReference(
      collector,
      context,
      "Durable Object script_name",
      object.script_name
    )

    if (object.class_name && !PASCAL_CASE_RE.test(object.class_name)) {
      collector.add(
        context.ref.label,
        "classe de Durable Object",
        object.class_name,
        `classe « ${object.class_name} » : PascalCase attendu`
      )
    }
  }
}

const BINDING_SUFFIXES: Partial<Record<string, string>> = {
  ratelimit: "_RATE_LIMITER",
  workflow: "_WORKFLOW",
  queue: "_QUEUE",
}

function checkBindings(collector: Collector, context: LevelContext): void {
  for (const binding of bindingsOf(context.ref.level)) {
    checkBindingName(
      collector,
      context,
      `binding ${binding.kind}`,
      binding.name,
      BINDING_SUFFIXES[binding.kind]
    )
  }
}

function levelContext(
  ref: LevelRef,
  config: WranglerConfig,
  options: NamingOptions,
  collector: Collector
): LevelContext | null {
  if (ref.key === null) {
    const env = config.env ? "local" : singleLevelEnvironment(config.name)

    return {
      ref,
      prefix: options.prefix,
      env,
      referenceEnvs: env === "local" ? ENVIRONMENTS : [env],
    }
  }

  const env = environmentOfKey(ref.key)

  if (env) {
    return { ref, prefix: options.prefix, env, referenceEnvs: [env] }
  }

  const prefix = clientPrefix(ref.key, ref.level, options)

  if (!prefix) {
    collector.add(
      ref.label,
      "préfixe client",
      ref.key,
      `env.${ref.key} est un déploiement client : il lui faut son propre préfixe, déclaré dans naming.clients de rc.config.json`
    )
    return null
  }

  if (!isValidPrefix(prefix)) {
    collector.add(
      ref.label,
      "préfixe client",
      prefix,
      `préfixe client « ${prefix} » : trois lettres minuscules attendues`
    )
    return null
  }

  return { ref, prefix, env: "prod", referenceEnvs: ["prod"] }
}

export function checkWranglerNaming(
  config: WranglerConfig,
  options: NamingOptions
): NamingResult {
  const collector = new Collector(options.file ?? "wrangler.jsonc")
  const legacy = new Set(options.legacy ?? [])

  if (!isWorkerRole(options.role)) {
    collector.add(
      "rc.config.json",
      "rôle",
      options.role,
      `rôle « ${options.role} » hors liste (${WORKER_ROLES.join(", ")}) : renomme la clé de l'app dans rc.config.json`
    )
  }

  for (const ref of levelsOf(config)) {
    const context = levelContext(ref, config, options, collector)

    if (!context) {
      continue
    }

    checkWorkerName(collector, context, options)
    checkAccount(collector, context, options)
    checkResources(collector, context, options)
    checkBindings(collector, context)
    checkVars(collector, context, options)
  }

  return {
    violations: collector.violations.filter(
      (violation) => !legacy.has(violation.value)
    ),
    tolerated: collector.violations.filter((violation) =>
      legacy.has(violation.value)
    ),
  }
}

export function formatNamingViolation(violation: NamingViolation): string {
  const hint = violation.suggestion ? ` → ${violation.suggestion}` : ""

  return `${violation.file} [${violation.level}] ${violation.message}${hint}`
}

export function formatNamingReport(result: NamingResult): string {
  const lines = result.violations.map(formatNamingViolation)

  if (result.tolerated.length > 0) {
    lines.push(
      `${result.tolerated.length} nom(s) hérité(s) toléré(s) par naming.legacy : ${[...new Set(result.tolerated.map((violation) => violation.value))].join(", ")}`
    )
  }

  if (result.violations.length === 0) {
    lines.unshift("Nommage Cloudflare conforme.")
  }

  return lines.join("\n")
}
