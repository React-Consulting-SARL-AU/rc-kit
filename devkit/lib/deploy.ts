import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"

import type { WranglerAuth } from "./wrangler-auth"
import type { Runner } from "./process"
import {
  declaredAccountId,
  type Deployment,
  deploymentOf,
  placeholderIds,
  readWranglerConfig,
  wranglerConfigPath,
} from "./wrangler"

export const BUILT_CONFIG = join("dist", "server", "wrangler.json")
export const DEPLOY_REDIRECT = join(".wrangler", "deploy", "config.json")

export interface BuiltConfig {
  name?: string
  targetEnvironment?: string
}

export function assertBuiltFor(
  built: BuiltConfig,
  deployment: Deployment
): void {
  if (built.name !== deployment.name) {
    throw new Error(
      `Le build vise « ${built.name ?? "?"} », pas ${deployment.name} (${deployment.usesEnv ? `env.${deployment.environment}` : "niveau haut"}). Rien n'a été déployé.`
    )
  }

  const expected = deployment.usesEnv ? deployment.environment : undefined

  if (
    built.targetEnvironment !== expected &&
    built.targetEnvironment !== undefined
  ) {
    throw new Error(
      `Le build cible l'environnement « ${built.targetEnvironment} », pas « ${expected ?? "niveau haut"} ». Rien n'a été déployé.`
    )
  }
}

export function redirectTarget(appDir: string): string | null {
  const redirect = join(appDir, DEPLOY_REDIRECT)

  if (!existsSync(redirect)) {
    return null
  }

  const { configPath } = JSON.parse(readFileSync(redirect, "utf8")) as {
    configPath?: string
  }

  return configPath ? resolve(dirname(redirect), configPath) : null
}

function hasBuildScript(appDir: string): boolean {
  const manifest = join(appDir, "package.json")

  if (!existsSync(manifest)) {
    return false
  }

  const { scripts } = JSON.parse(readFileSync(manifest, "utf8")) as {
    scripts?: Record<string, string>
  }

  return Boolean(scripts?.build)
}

export interface DeployInput {
  app: string
  appDir: string
  environment: string
  dryRun: boolean
  runner: Runner
  auth?: WranglerAuth
  log?: (line: string) => void
}

export interface DeployOutcome {
  worker: string
  mode: "built" | "source"
  command: string[]
}

function run(
  runner: Runner,
  command: string[],
  cwd: string,
  env?: Record<string, string>
): void {
  const result = runner(command, { cwd, env, inherit: true })

  if (result.exitCode !== 0) {
    throw new Error(`\`${command.join(" ")}\` a échoué (${cwd}).`)
  }
}

export function deployApp(input: DeployInput): DeployOutcome {
  const log = input.log ?? console.log
  const configPath = wranglerConfigPath(input.appDir)
  const config = readWranglerConfig(input.appDir)
  const deployment = deploymentOf(
    config,
    input.environment,
    `${input.app}/wrangler.jsonc`
  )
  const placeholders = placeholderIds(deployment.level)

  if (placeholders.length > 0 && !input.dryRun) {
    throw new Error(
      `${deployment.name} : identifiants factices (${placeholders.join(", ")}). Crée les ressources et colle leurs ids avant de déployer.`
    )
  }

  const builtPath = join(input.appDir, BUILT_CONFIG)
  const buildStartedAt = Date.now()
  const builds = hasBuildScript(input.appDir)

  if (builds) {
    log(
      `${input.app} : build pour ${deployment.name}${deployment.usesEnv ? ` (CLOUDFLARE_ENV=${deployment.environment})` : ""}`
    )
    run(
      input.runner,
      ["bun", "run", "build"],
      input.appDir,
      deployment.usesEnv
        ? { CLOUDFLARE_ENV: deployment.environment }
        : undefined
    )
  }

  const dryRunFlag = input.dryRun ? ["--dry-run"] : []
  const wranglerEnv = () => input.auth?.(declaredAccountId(config, deployment))

  if (existsSync(builtPath)) {
    if (builds && statSync(builtPath).mtimeMs < buildStartedAt - 1000) {
      throw new Error(
        `${input.app} : le build n'a pas réécrit ${BUILT_CONFIG}, il date d'un build précédent. Rien n'a été déployé.`
      )
    }

    assertBuiltFor(
      JSON.parse(readFileSync(builtPath, "utf8")) as BuiltConfig,
      deployment
    )

    if (redirectTarget(input.appDir) !== builtPath) {
      throw new Error(
        `${input.app} : ${DEPLOY_REDIRECT} ne pointe pas vers ${BUILT_CONFIG} : wrangler déploierait une autre configuration. Rien n'a été déployé.`
      )
    }

    log(`${input.app} : build vérifié, ${deployment.name}`)

    const command = ["bun", "x", "wrangler", "deploy", ...dryRunFlag]

    run(input.runner, command, input.appDir, wranglerEnv())

    return { worker: deployment.name, mode: "built", command }
  }

  const command = [
    "bun",
    "x",
    "wrangler",
    "deploy",
    "--config",
    configPath,
    ...(deployment.usesEnv ? ["--env", deployment.environment] : []),
    ...dryRunFlag,
  ]

  log(`${input.app} : déploiement de ${deployment.name} depuis ${configPath}`)
  run(input.runner, command, input.appDir, wranglerEnv())

  return { worker: deployment.name, mode: "source", command }
}
