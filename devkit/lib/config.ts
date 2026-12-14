import { existsSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, join, resolve } from "node:path"

import { parseJsonc } from "./jsonc"
import { type JsonSchema, validateSchema } from "./json-schema"
import { type Account, isAccount } from "./naming"
import { CONFIG_FILE, SCHEMA_PATH } from "./paths"

export const DEFAULT_ENVIRONMENT = "production"
export const PLACEHOLDER_PROJECT_ID = "00000000-0000-0000-0000-000000000000"

const DEFAULT_INFISICAL_ENVIRONMENTS: Record<string, string> = {
  dev: "dev",
  production: "prod",
}

export interface BuildConfig {
  vars?: Record<string, string>
  public?: string[]
  secrets?: string[]
}

export interface AppConfig {
  path: string
  dependsOn?: string[]
  optionalSecrets?: string[]
  localOnlyBindings?: string[]
  build?: BuildConfig
}

export interface DevEnvFile {
  path: string
  include?: string[]
  exclude?: string[]
  generate?: string[]
}

export interface DevTarget {
  path: string
  label: string
  url?: string
  companions?: string[]
  host?: string
}

export interface DevConfig {
  targets: Record<string, DevTarget>
  presets?: Record<string, string[]>
  defaultPreset?: string
  bootstrap?: string[]
}

export interface InfisicalConfig {
  projectId: string
  environments?: Record<string, string>
}

export interface SentryConfig {
  org: string
  url?: string
  projects: Record<string, string>
}

export interface DatabaseCommand {
  command: string[]
  cwd?: string
}

export interface NeonDatabaseConfig {
  production: {
    projectId: string
    projectName: string
    endpointId?: string
  }
  devProjectName?: string
  featureBranchTtlDays?: number
}

export interface DatabaseConfig {
  provider: "neon" | "d1"
  envFile?: string
  migrate?: DatabaseCommand
  seed?: DatabaseCommand
  neon?: NeonDatabaseConfig
  d1?: { app: string; binding: string }
}

export interface PrismaRuntimePatch {
  markers: string[]
  specifier?: string
  hint?: string
}

export interface PrismaConfig {
  dir?: string
  schema?: string
  clients?: string[]
  stamp?: string
  runtimePatch?: PrismaRuntimePatch
}

export interface I18nOutput {
  path: string
  include?: string[]
  exclude?: string[]
}

export interface I18nSource {
  directory: string
  namespace?: string
}

export interface I18nConfig {
  messages?: string
  locales: string[]
  outputs: I18nOutput[]
  extraSources?: I18nSource[]
}

export interface RcConfig {
  project: string
  kit?: string
  prefix: string
  account: Account
  apps: Record<string, AppConfig>
  build?: BuildConfig
  envAliases?: Record<string, string>
  infisical: InfisicalConfig
  sentry?: SentryConfig
  devEnvFiles?: DevEnvFile[]
  naming?: {
    legacy?: string[]
    externalWorkers?: string[]
    clients?: Record<string, string>
  }
  dev?: DevConfig
  database?: DatabaseConfig
  prisma?: PrismaConfig
  i18n?: I18nConfig
}

export interface LoadedConfig {
  config: RcConfig
  configPath: string
  root: string
}

export class ConfigError extends Error {
  readonly details: string[]

  constructor(message: string, details: string[] = []) {
    super(message)
    this.details = details
  }
}

let cachedSchema: JsonSchema | undefined

export function rcConfigSchema(): JsonSchema {
  cachedSchema ??= JSON.parse(readFileSync(SCHEMA_PATH, "utf8")) as JsonSchema

  return cachedSchema
}

function dependencyErrors(apps: Record<string, AppConfig>): string[] {
  const errors: string[] = []

  for (const [name, app] of Object.entries(apps)) {
    for (const dependency of app.dependsOn ?? []) {
      if (!Object.hasOwn(apps, dependency)) {
        errors.push(`/apps/${name}/dependsOn : app inconnue « ${dependency} »`)
      }
    }
  }

  if (errors.length === 0) {
    try {
      deployOrder(apps, Object.keys(apps))
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error))
    }
  }

  return errors
}

function hostErrors(
  dev: DevConfig,
  name: string,
  host: string | undefined
): string[] {
  if (host === undefined) {
    return []
  }

  if (!Object.hasOwn(dev.targets, host)) {
    return [`/dev/targets/${name}/host : cible inconnue « ${host} »`]
  }

  if (host === name) {
    return [`/dev/targets/${name}/host : une cible ne s'héberge pas elle-même`]
  }

  if (dev.targets[host]?.host !== undefined) {
    return [`/dev/targets/${name}/host : « ${host} » est elle-même hébergée`]
  }

  return []
}

function devErrors(dev: DevConfig | undefined): string[] {
  if (!dev) {
    return []
  }

  const targets = Object.keys(dev.targets)
  const presets = Object.entries(dev.presets ?? {})
  const errors: string[] = []

  for (const [name, target] of Object.entries(dev.targets)) {
    for (const companion of target.companions ?? []) {
      if (!targets.includes(companion)) {
        errors.push(
          `/dev/targets/${name}/companions : cible inconnue « ${companion} »`
        )
      }
    }

    errors.push(...hostErrors(dev, name, target.host))
  }

  for (const [preset, members] of presets) {
    if (targets.includes(preset)) {
      errors.push(`/dev/presets/${preset} : même nom qu'une cible`)
    }

    for (const member of members) {
      if (!targets.includes(member)) {
        errors.push(`/dev/presets/${preset} : cible inconnue « ${member} »`)
      }
    }
  }

  if (
    dev.defaultPreset &&
    !Object.hasOwn(dev.presets ?? {}, dev.defaultPreset)
  ) {
    errors.push(
      `/dev/defaultPreset : préréglage inconnu « ${dev.defaultPreset} »`
    )
  }

  return errors
}

function databaseErrors(config: RcConfig): string[] {
  const database = config.database

  if (!database) {
    return []
  }

  if (database.provider === "neon") {
    const production = database.neon?.production

    if (!production) {
      return ["/database/neon : requis avec provider neon"]
    }

    if (database.d1) {
      return ["/database/d1 : réservé à provider d1"]
    }

    const devName =
      database.neon?.devProjectName ?? `${production.projectName}-dev`

    return devName === production.projectName
      ? [
          "/database/neon/devProjectName : la base de dev doit être un autre projet que la production",
        ]
      : []
  }

  if (!database.d1) {
    return ["/database/d1 : requis avec provider d1"]
  }

  if (database.neon) {
    return ["/database/neon : réservé à provider neon"]
  }

  return Object.hasOwn(config.apps, database.d1.app)
    ? []
    : [`/database/d1/app : app inconnue « ${database.d1.app} »`]
}

export function validateConfig(value: unknown): string[] {
  const errors = validateSchema(value, rcConfigSchema()).map(
    (error) => `${error.path || "/"} : ${error.message}`
  )

  if (errors.length > 0) {
    return errors
  }

  const config = value as RcConfig

  if (!isAccount(config.account)) {
    return [`/account : compte inconnu`]
  }

  return [
    ...dependencyErrors(config.apps),
    ...devErrors(config.dev),
    ...databaseErrors(config),
  ]
}

export function parseConfig(source: string, configPath: string): RcConfig {
  let value: unknown

  try {
    value = parseJsonc(source)
  } catch (error) {
    throw new ConfigError(
      `${configPath} n'est pas un JSON valide : ${error instanceof Error ? error.message : String(error)}`
    )
  }

  const errors = validateConfig(value)

  if (errors.length > 0) {
    throw new ConfigError(`${configPath} est invalide.`, errors)
  }

  return value as RcConfig
}

export function findProjectRoot(start: string): string {
  let dir = resolve(start)

  while (!existsSync(join(dir, CONFIG_FILE))) {
    const parent = dirname(dir)

    if (parent === dir) {
      return resolve(start)
    }

    dir = parent
  }

  return dir
}

export function resolveConfigPath(root: string, explicit?: string): string {
  if (!explicit) {
    return join(root, CONFIG_FILE)
  }

  return isAbsolute(explicit) ? explicit : resolve(process.cwd(), explicit)
}

export function loadConfig(options: {
  root: string
  config?: string
}): LoadedConfig {
  const configPath = resolveConfigPath(options.root, options.config)

  if (!existsSync(configPath)) {
    throw new ConfigError(
      `Aucun ${CONFIG_FILE} trouvé (${configPath}). Crée-le à la racine du projet (voir docs/rc-config.md) ou passe --config <chemin>.`
    )
  }

  return {
    config: parseConfig(readFileSync(configPath, "utf8"), configPath),
    configPath,
    root: options.root,
  }
}

export function deployOrder(
  apps: Record<string, AppConfig>,
  selected: string[]
): string[] {
  const order: string[] = []
  const state = new Map<string, "visiting" | "done">()

  function visit(name: string, trail: string[]): void {
    if (state.get(name) === "done") {
      return
    }

    if (state.get(name) === "visiting") {
      throw new Error(
        `/apps : dépendance circulaire ${[...trail, name].join(" → ")}`
      )
    }

    state.set(name, "visiting")

    for (const dependency of apps[name]?.dependsOn ?? []) {
      visit(dependency, [...trail, name])
    }

    state.set(name, "done")
    order.push(name)
  }

  for (const name of selected) {
    visit(name, [])
  }

  return order
}

export interface InfisicalTarget {
  projectId: string
  environment: string
}

export function envVarSuffix(environment: string): string {
  return environment.toUpperCase().replaceAll("-", "_")
}

export function infisicalEnvironment(
  config: RcConfig,
  environment: string,
  env: Record<string, string | undefined> = process.env
): string {
  return (
    env[`INFISICAL_ENV_${envVarSuffix(environment)}`] ||
    config.infisical.environments?.[environment] ||
    DEFAULT_INFISICAL_ENVIRONMENTS[environment] ||
    environment
  )
}

export function infisicalTarget(
  config: RcConfig,
  environment: string,
  env: Record<string, string | undefined> = process.env
): InfisicalTarget {
  return {
    projectId: env.INFISICAL_PROJECT_ID || config.infisical.projectId,
    environment: infisicalEnvironment(config, environment, env),
  }
}

export function appDir(loaded: LoadedConfig, app: string): string {
  const entry = loaded.config.apps[app]

  if (!entry) {
    throw new Error(
      `App inconnue « ${app} ». Apps de ${loaded.configPath} : ${Object.keys(loaded.config.apps).join(", ")}.`
    )
  }

  return resolve(loaded.root, entry.path)
}
