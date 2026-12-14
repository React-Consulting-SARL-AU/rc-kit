import type { Runner } from "./process"
import type { Deployment } from "./wrangler"
import { requiredSecrets } from "./wrangler"

export const CLI_KEY_PREFIX = "CLI_"

export interface SecretRoute {
  app: string
  worker: string
  required: string[]
  optional: string[]
  missing: string[]
  keys: string[]
}

export function routeSecrets(input: {
  app: string
  deployment: Deployment
  optionalSecrets?: readonly string[]
  values: Record<string, string>
}): SecretRoute {
  const required = requiredSecrets(input.deployment.level)
  const optional = (input.optionalSecrets ?? []).filter(
    (key) => !required.includes(key) && Boolean(input.values[key])
  )
  const missing = required.filter((key) => !input.values[key])

  return {
    app: input.app,
    worker: input.deployment.name,
    required,
    optional,
    missing,
    keys: [...required.filter((key) => input.values[key]), ...optional],
  }
}

export function unroutedFields(
  values: Record<string, string>,
  routes: SecretRoute[],
  declaredOptional: readonly string[] = []
): string[] {
  const routed = new Set([
    ...routes.flatMap((route) => [...route.required, ...route.keys]),
    ...declaredOptional,
  ])

  return Object.keys(values).filter(
    (key) => !(routed.has(key) || key.startsWith(CLI_KEY_PREFIX))
  )
}

export function secretPayload(
  route: SecretRoute,
  values: Record<string, string>,
  stale: string[] = []
): Record<string, string | null> {
  return {
    ...Object.fromEntries(route.keys.map((key) => [key, values[key] ?? ""])),
    ...Object.fromEntries(stale.map((key) => [key, null])),
  }
}

export function wranglerTargetArgs(
  configPath: string,
  deployment: Deployment
): string[] {
  return [
    "--config",
    configPath,
    ...(deployment.usesEnv ? ["--env", deployment.environment] : []),
  ]
}

export function parseSecretList(stdout: string): string[] | null {
  const trimmed = stdout.trim()
  const start = trimmed.indexOf("[")

  if (start === -1) {
    return null
  }

  try {
    const rows = JSON.parse(trimmed.slice(start)) as { name?: unknown }[]

    return rows
      .map((row) => row.name)
      .filter((name): name is string => typeof name === "string")
  } catch {
    return null
  }
}

export function listDeployedSecrets(input: {
  appDir: string
  configPath: string
  deployment: Deployment
  runner: Runner
  env?: Record<string, string>
}): string[] {
  const result = input.runner(
    [
      "bun",
      "x",
      "wrangler",
      "secret",
      "list",
      "--format",
      "json",
      ...wranglerTargetArgs(input.configPath, input.deployment),
    ],
    { cwd: input.appDir, env: input.env }
  )

  if (result.exitCode !== 0) {
    throw new Error(
      `\`wrangler secret list\` a échoué pour ${input.deployment.name}.\n${(result.stderr || result.stdout).trim()}`
    )
  }

  const names = parseSecretList(result.stdout)

  if (!names) {
    throw new Error(
      `Liste des secrets de ${input.deployment.name} illisible :\n${result.stdout.trim()}`
    )
  }

  return names
}
