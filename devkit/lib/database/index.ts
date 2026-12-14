import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"

import {
  appDir,
  type DatabaseCommand,
  type DatabaseConfig,
  type LoadedConfig,
  type NeonDatabaseConfig,
} from "../config"
import { applyEnvValues, parseEnvFile } from "../env-file"
import type { Runner } from "../process"
import { readWranglerConfig } from "../wrangler"
import type { WranglerAuth } from "../wrangler-auth"
import {
  DEFAULT_FEATURE_TTL_DAYS,
  devBranchForGitBranch,
  directConnectionString,
  ensureDevBranch,
  localGuardErrors,
  NeonCli,
  productionConnection,
  resolveDevProject,
  waitForBranch,
  type WaitOptions,
} from "./neon"

export type DatabaseTarget = "local" | "production"

export const DEFAULT_ENV_FILE = ".env.local"

const NEON_MIGRATE: DatabaseCommand = {
  command: ["bun", "x", "prisma", "migrate", "deploy"],
  cwd: "packages/db",
}

const WAKING_DATABASE_RE = /P1001|Can't reach database server|ECONNREFUSED/i

export function databaseConfigOf(loaded: LoadedConfig): DatabaseConfig {
  const database = loaded.config.database

  if (!database) {
    throw new Error(
      `${loaded.configPath} n'a pas de clé database : voir docs/rc-config.md.`
    )
  }

  return database
}

function neonConfigOf(database: DatabaseConfig): NeonDatabaseConfig {
  if (database.provider !== "neon" || !database.neon) {
    throw new Error("Cette commande ne concerne que provider neon.")
  }

  return database.neon
}

export function envFilePath(loaded: LoadedConfig): string {
  return resolve(
    loaded.root,
    databaseConfigOf(loaded).envFile ?? DEFAULT_ENV_FILE
  )
}

export function readLocalEnv(loaded: LoadedConfig): Map<string, string> {
  const path = envFilePath(loaded)

  return existsSync(path) ? parseEnvFile(readFileSync(path, "utf8")) : new Map()
}

export function currentGitBranch(root: string, runner: Runner): string {
  const branch = runner(["git", "branch", "--show-current"], {
    cwd: root,
  }).stdout.trim()

  if (!branch) {
    throw new Error(
      "Branche git indéterminée (HEAD détachée ?) : passe la branche en argument."
    )
  }

  return branch
}

function readEnvOrExample(path: string): string {
  if (existsSync(path)) {
    return readFileSync(path, "utf8")
  }

  const example = join(dirname(path), ".env.example")

  return existsSync(example) ? readFileSync(example, "utf8") : ""
}

export interface DevEnvOptions extends WaitOptions {
  gitBranch: string
  runner: Runner
  log?: (line: string) => void
}

export function writeDevEnv(
  loaded: LoadedConfig,
  options: DevEnvOptions
): string {
  const neon = neonConfigOf(databaseConfigOf(loaded))
  const cli = new NeonCli(options.runner)

  if (!cli.authenticated()) {
    throw new Error(
      "neonctl doit être installé et connecté : lance « neonctl auth »."
    )
  }

  const project = resolveDevProject(cli, neon)
  const target = devBranchForGitBranch(options.gitBranch)

  ensureDevBranch(cli, project.id, target, {
    ttlDays: neon.featureBranchTtlDays ?? DEFAULT_FEATURE_TTL_DAYS,
    now: options.now,
    log: options.log,
  })
  waitForBranch(cli, project.id, target.branch, options)

  const connection = cli.connection(project.id, target.branch)
  const path = envFilePath(loaded)
  const current = readEnvOrExample(path)

  writeFileSync(
    path,
    applyEnvValues(current, {
      APP_ENV: "local",
      DATABASE_URL: connection.pooled,
      DATABASE_URL_UNPOOLED: connection.direct,
      NEON_BRANCH: target.branch,
      NEON_PROJECT_ID: project.id,
      NEON_PROJECT_NAME: project.name,
    })
  )

  return target.branch
}

export function assertLocalTarget(loaded: LoadedConfig): Map<string, string> {
  const database = databaseConfigOf(loaded)
  const env = readLocalEnv(loaded)

  if (database.provider !== "neon" || !database.neon) {
    return env
  }

  const errors = localGuardErrors(env, database.neon)

  if (errors.length > 0) {
    throw new Error(
      [
        `Commande de base locale bloquée (${envFilePath(loaded)}) :`,
        ...errors.map((error) => `  - ${error}`),
        "  → Lance « rc db:env » pour réécrire les chaînes de connexion de dev.",
      ].join("\n")
    )
  }

  return env
}

export function migrateCommand(
  loaded: LoadedConfig,
  target: DatabaseTarget
): DatabaseCommand {
  const database = databaseConfigOf(loaded)

  if (database.migrate) {
    return database.migrate
  }

  if (database.provider === "neon") {
    return NEON_MIGRATE
  }

  const d1 = database.d1 as { app: string; binding: string }
  const location =
    target === "production" ? ["--remote", "--env", "production"] : ["--local"]

  return {
    command: [
      "bun",
      "x",
      "wrangler",
      "d1",
      "migrations",
      "apply",
      d1.binding,
      ...location,
    ],
    cwd: loaded.config.apps[d1.app]?.path,
  }
}

export function seedCommand(loaded: LoadedConfig): DatabaseCommand {
  const seed = databaseConfigOf(loaded).seed

  if (!seed) {
    throw new Error(
      `${loaded.configPath} n'a pas de database.seed : ajoute la commande de seed du projet.`
    )
  }

  return seed
}

export function productionLabel(loaded: LoadedConfig): string {
  const database = databaseConfigOf(loaded)

  return database.neon?.production.projectName ?? loaded.config.project
}

function d1AccountId(loaded: LoadedConfig, app: string): string | undefined {
  const config = readWranglerConfig(appDir(loaded, app))

  return config.env?.production?.account_id ?? config.account_id
}

export function targetEnv(
  loaded: LoadedConfig,
  target: DatabaseTarget,
  runner: Runner,
  auth?: WranglerAuth
): Record<string, string> {
  const database = databaseConfigOf(loaded)
  const base = { RC_DATABASE_TARGET: target }

  if (database.provider !== "neon") {
    if (target !== "production" || !auth || !database.d1) {
      return base
    }

    return { ...base, ...auth(d1AccountId(loaded, database.d1.app)) }
  }

  if (target === "local") {
    const env = assertLocalTarget(loaded)

    return {
      ...base,
      APP_ENV: "local",
      DATABASE_URL: env.get("DATABASE_URL") ?? "",
      DATABASE_URL_UNPOOLED:
        env.get("DATABASE_URL_UNPOOLED") ??
        directConnectionString(env.get("DATABASE_URL") ?? ""),
    }
  }

  const url = productionConnection(new NeonCli(runner), neonConfigOf(database))

  return {
    ...base,
    APP_ENV: "production",
    ENVIRONMENT: "production",
    DATABASE_URL: url,
    DATABASE_URL_UNPOOLED: url,
  }
}

export interface RunDatabaseOptions {
  attempts?: number
  delayMs?: number
  sleep?: (ms: number) => void
  write?: (text: string) => void
}

export function runDatabaseCommand(
  loaded: LoadedConfig,
  command: DatabaseCommand,
  env: Record<string, string>,
  runner: Runner,
  options: RunDatabaseOptions = {}
): number {
  const attempts = options.attempts ?? 6
  const sleep = options.sleep ?? Bun.sleepSync
  const write = options.write ?? ((text) => process.stdout.write(text))
  const cwd = resolve(loaded.root, command.cwd ?? ".")

  for (let attempt = 1; ; attempt += 1) {
    const result = runner(command.command, { cwd, env })
    const output = `${result.stdout}${result.stderr}`
    const waking = result.exitCode !== 0 && WAKING_DATABASE_RE.test(output)

    if (!waking || attempt >= attempts) {
      write(output)

      return result.exitCode
    }

    write(
      `  · base injoignable, sans doute en réveil (essai ${attempt}/${attempts})…\n`
    )
    sleep(options.delayMs ?? 10_000)
  }
}

export function deleteFeatureBranch(
  loaded: LoadedConfig,
  gitBranch: string,
  runner: Runner
): string | null {
  const neon = neonConfigOf(databaseConfigOf(loaded))
  const target = devBranchForGitBranch(gitBranch)

  if (!target.disposable) {
    throw new Error(
      `Suppression refusée : ${target.branch} n'est pas une branche feature/*.`
    )
  }

  const cli = new NeonCli(runner)
  const project = resolveDevProject(cli, neon)

  if (
    !cli.branches(project.id).some((branch) => branch.name === target.branch)
  ) {
    return null
  }

  cli.deleteBranch(project.id, target.branch)

  return target.branch
}
