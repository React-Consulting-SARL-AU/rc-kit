import { type InfisicalTarget, infisicalTarget, type RcConfig } from "./config"
import {
  type ProjectSecretsOptions,
  readProjectSecrets,
  type SecretsResult,
} from "./infisical"

export const CLOUDFLARE_ACCESS_KEY = "CLI_CLOUDFLARE_TOKEN"
export const EXPO_ACCESS_KEY = "CLI_EXPO_TOKEN"
export const NPM_ACCESS_KEY = "CLI_NPM_TOKEN"
export const CLI_ACCESS_KEYS = [
  CLOUDFLARE_ACCESS_KEY,
  EXPO_ACCESS_KEY,
  NPM_ACCESS_KEY,
]

export const PLATFORM_PROJECT_ID = "133b438e-3e71-4752-8788-c1d844798427"
export const PLATFORM_PROJECT_NAME = "React Consulting - Shared"
export const PLATFORM_PROJECT_ENV_KEY = "INFISICAL_PLATFORM_PROJECT_ID"
const PLATFORM_ENVIRONMENT = "prod"

export type AccessResult =
  | { ok: true; value: string }
  | { ok: false; reason: string }

export type CliAccess = (key: string) => AccessResult

export interface AccessSource {
  label: string
  read: () => SecretsResult
}

/** The shared Infisical project that holds the CLI_* tokens of every project. */
export function platformTarget(
  env: Record<string, string | undefined> = process.env
): InfisicalTarget {
  return {
    projectId: env[PLATFORM_PROJECT_ENV_KEY]?.trim() || PLATFORM_PROJECT_ID,
    environment: PLATFORM_ENVIRONMENT,
  }
}

function cached(source: AccessSource): () => SecretsResult {
  let result: SecretsResult | undefined

  return () => {
    result ??= source.read()

    return result
  }
}

/** Reads a key from the environment, then from each source in order, each read at most once. */
export function accessReader(
  sources: AccessSource[],
  env: Record<string, string | undefined> = process.env
): CliAccess {
  const readers = sources.map((source) => ({
    label: source.label,
    read: cached(source),
  }))

  return (key) => {
    const local = env[key]?.trim()

    if (local) {
      return { ok: true, value: local }
    }

    const misses: string[] = []

    for (const { label, read } of readers) {
      const secrets = read()

      if (!secrets.ok) {
        misses.push(`${label} illisible : ${secrets.reason}`)
        continue
      }

      const value = secrets.values[key]

      if (value) {
        return { ok: true, value }
      }

      misses.push(`absent de ${label}`)
    }

    return {
      ok: false,
      reason: [`${key} absent de l'environnement`, ...misses].join(", "),
    }
  }
}

export interface CliAccessInput {
  root: string
  project?: InfisicalTarget
  options?: ProjectSecretsOptions
}

/** The shared platform project first, then the project's own secrets. */
export function cliAccessSources({
  root,
  project,
  options = {},
}: CliAccessInput): AccessSource[] {
  const platform = platformTarget(options.env)
  const sources: AccessSource[] = [
    {
      label: `Infisical (projet partagé « ${PLATFORM_PROJECT_NAME} », ${platform.environment})`,
      read: () => readProjectSecrets(platform, root, options),
    },
  ]

  if (project && project.projectId !== platform.projectId) {
    sources.push({
      label: `Infisical (projet ${project.projectId}, ${project.environment})`,
      read: () => readProjectSecrets(project, root, options),
    })
  }

  return sources
}

export function cliAccess(input: CliAccessInput): CliAccess {
  return accessReader(cliAccessSources(input), input.options?.env)
}

export function projectCliAccess(
  root: string,
  config: RcConfig,
  environment = "production",
  options: ProjectSecretsOptions = {}
): CliAccess {
  return cliAccess({
    root,
    project: infisicalTarget(config, environment, options.env),
    options,
  })
}
