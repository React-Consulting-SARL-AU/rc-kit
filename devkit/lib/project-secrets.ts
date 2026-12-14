import { type CliAccess, projectCliAccess } from "./cli-access"
import { findProjectRoot, infisicalTarget, loadConfig } from "./config"
import { withEnvAliases } from "./env-aliases"
import { readProjectSecrets } from "./infisical"
import type { Runner } from "./process"

export interface ProjectSecretsOptions {
  cwd?: string
  env?: Record<string, string | undefined>
  runner?: Runner
}

const cache = new Map<string, Record<string, string>>()
const cliReaders = new Map<string, CliAccess>()

export function projectSecrets(
  environment = "dev",
  options: ProjectSecretsOptions = {}
): Record<string, string> {
  const env = options.env ?? process.env
  const root = findProjectRoot(options.cwd ?? process.cwd())
  const { config } = loadConfig({ root })
  const target = infisicalTarget(config, environment, env)
  const cacheKey = [root, target.projectId, target.environment].join("\0")
  const cached = cache.get(cacheKey)

  if (cached) {
    return cached
  }

  const result = readProjectSecrets(target, root, {
    env,
    runner: options.runner,
  })

  if (!result.ok) {
    throw new Error(`Infisical : ${result.reason}`)
  }

  const values = withEnvAliases(result.values, config.envAliases)

  cache.set(cacheKey, values)

  return values
}

export function projectSecret(
  key: string,
  environment = "dev",
  options: ProjectSecretsOptions = {}
): string | undefined {
  return projectSecrets(environment, options)[key]
}

/** A token of rc (CLI_EXPO_TOKEN, CLI_NPM_TOKEN…): environment, shared Infisical project, then the project's prod secrets. */
export function cliSecret(
  key: string,
  options: ProjectSecretsOptions = {}
): string {
  const env = options.env ?? process.env
  const root = findProjectRoot(options.cwd ?? process.cwd())
  const reader =
    cliReaders.get(root) ??
    projectCliAccess(root, loadConfig({ root }).config, "production", {
      env,
      runner: options.runner,
    })

  cliReaders.set(root, reader)

  const result = reader(key)

  if (!result.ok) {
    throw new Error(`Infisical : ${result.reason}`)
  }

  return result.value
}

export function clearProjectSecretsCache(): void {
  cache.clear()
  cliReaders.clear()
}
