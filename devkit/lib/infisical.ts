import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

import type { InfisicalTarget } from "./config"
import { type Runner, runCommand } from "./process"

const KEY_RE = /^[A-Z][A-Z0-9_]*$/

export const TOKEN_FILE = ".infisical-token"

export const MACHINE_IDENTITY_KEYS = [
  "INFISICAL_UNIVERSAL_AUTH_CLIENT_ID",
  "INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET",
] as const

const INFISICAL_TIMEOUT_MS = 60_000

export interface Credential {
  token: string
  source: "file" | "machine-identity"
}

export interface ProjectSecretsOptions {
  runner?: Runner
  env?: Record<string, string | undefined>
  home?: string
}

export type SecretsResult =
  | { ok: true; values: Record<string, string> }
  | { ok: false; reason: string }

export type TokenResult =
  | { ok: true; token: string }
  | { ok: false; reason: string }

export type ProjectToken =
  | { ok: true; token?: string }
  | { ok: false; reason: string }

interface InfisicalSecret {
  key?: unknown
  value?: unknown
}

export function parseSecrets(json: string): Record<string, string> {
  const rows = JSON.parse(json) as InfisicalSecret[]
  const values: Record<string, string> = {}

  for (const row of rows) {
    if (
      typeof row.key !== "string" ||
      !KEY_RE.test(row.key) ||
      typeof row.value !== "string" ||
      row.value === ""
    ) {
      continue
    }

    values[row.key] = row.value
  }

  return values
}

export function infisicalAvailable(runner: Runner = runCommand): boolean {
  return runner(["infisical", "--version"]).exitCode === 0
}

export function isTokenFileTracked(
  root: string,
  runner: Runner = runCommand
): boolean {
  return (
    runner(["git", "ls-files", "--error-unmatch", TOKEN_FILE], { cwd: root })
      .exitCode === 0
  )
}

export function readProjectToken(
  root: string,
  runner: Runner = runCommand
): ProjectToken {
  const file = join(root, TOKEN_FILE)

  if (!existsSync(file)) {
    return { ok: true }
  }

  if (isTokenFileTracked(root, runner)) {
    return {
      ok: false,
      reason: `${TOKEN_FILE} est suivi par git : retire-le de l'index (\`git rm --cached ${TOKEN_FILE}\`), ajoute-le à .gitignore, puis relance.`,
    }
  }

  const token = readFileSync(file, "utf8").trim()

  return token === ""
    ? { ok: false, reason: `${TOKEN_FILE} est vide.` }
    : { ok: true, token }
}

export function hasMachineIdentity(
  env: Record<string, string | undefined> = process.env
): boolean {
  return MACHINE_IDENTITY_KEYS.every((key) => Boolean(env[key]?.trim()))
}

export function machineIdentityToken(
  runner: Runner = runCommand,
  env: Record<string, string | undefined> = process.env
): TokenResult {
  const result = runner(
    ["infisical", "login", "--method=universal-auth", "--silent", "--plain"],
    {
      input: "",
      env: Object.fromEntries(
        MACHINE_IDENTITY_KEYS.map((key) => [key, env[key]])
      ),
      timeoutMs: INFISICAL_TIMEOUT_MS,
    }
  )
  const token = result.stdout.trim()

  if (result.exitCode !== 0 || token === "") {
    return {
      ok: false,
      reason: `l'identité machine (${MACHINE_IDENTITY_KEYS.join(", ")}) a été refusée par Infisical.\n  ${result.timedOut ? "pas de réponse d'Infisical" : result.stderr.trim() || "erreur inconnue"}`,
    }
  }

  return { ok: true, token }
}

interface InfisicalCliProfile {
  name?: unknown
  email?: unknown
}

interface InfisicalCliConfig {
  loggedInUserEmail?: unknown
  activeProfile?: unknown
  profiles?: unknown
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value !== ""
}

function hasActiveProfile(config: InfisicalCliConfig): boolean {
  if (
    !isNonEmptyString(config.activeProfile) ||
    !Array.isArray(config.profiles)
  ) {
    return false
  }

  return config.profiles.some(
    (profile: InfisicalCliProfile | null) =>
      profile?.name === config.activeProfile && isNonEmptyString(profile?.email)
  )
}

export function hasLoginSession(home: string = homedir()): boolean {
  const file = join(home, ".infisical", "infisical-config.json")

  if (!existsSync(file)) {
    return false
  }

  try {
    const config = JSON.parse(readFileSync(file, "utf8")) as InfisicalCliConfig

    return (
      isNonEmptyString(config.loggedInUserEmail) || hasActiveProfile(config)
    )
  } catch {
    return true
  }
}

function refusal(credential: Credential | undefined): string {
  if (credential?.source === "file") {
    return `jeton de ${TOKEN_FILE} refusé, expiré ou sans accès à cet environnement`
  }

  if (credential?.source === "machine-identity") {
    return "identité machine sans accès à cet environnement"
  }

  return "session fermée ? lance `infisical login`"
}

const MISSING_CLI: SecretsResult = {
  ok: false,
  reason:
    "la CLI Infisical (`infisical`) est introuvable. Installe-la avec `brew install infisical/get-cli/infisical` (ou la méthode de ton système), puis lance `infisical login`.",
}

export function readSecrets(
  target: InfisicalTarget,
  runner: Runner = runCommand,
  credential?: Credential
): SecretsResult {
  return infisicalAvailable(runner)
    ? exportSecrets(target, runner, credential)
    : MISSING_CLI
}

function exportSecrets(
  target: InfisicalTarget,
  runner: Runner,
  credential?: Credential
): SecretsResult {
  const result = runner(
    [
      "infisical",
      "export",
      "--projectId",
      target.projectId,
      "--env",
      target.environment,
      "--format",
      "json",
      "--silent",
    ],
    {
      input: "",
      env: credential ? { INFISICAL_TOKEN: credential.token } : undefined,
      timeoutMs: INFISICAL_TIMEOUT_MS,
    }
  )

  if (result.timedOut) {
    return {
      ok: false,
      reason: `\`infisical export\` n'a pas répondu en ${INFISICAL_TIMEOUT_MS / 1000} s (session expirée qui attend un login dans le navigateur ?). Lance \`infisical login\`, ou définis ${MACHINE_IDENTITY_KEYS.join(" et ")}.`,
    }
  }

  if (result.exitCode !== 0) {
    return {
      ok: false,
      reason: `impossible de lire les secrets de l'environnement « ${target.environment} » du projet Infisical ${target.projectId} (${refusal(credential)}).\n  ${result.stderr.trim() || "erreur inconnue"}`,
    }
  }

  try {
    return { ok: true, values: parseSecrets(result.stdout) }
  } catch {
    return {
      ok: false,
      reason: "réponse illisible de `infisical export`.",
    }
  }
}

function readWithMachineIdentity(
  target: InfisicalTarget,
  runner: Runner,
  env: Record<string, string | undefined>
): SecretsResult {
  const login = machineIdentityToken(runner, env)

  if (!login.ok) {
    return login
  }

  return exportSecrets(target, runner, {
    token: login.token,
    source: "machine-identity",
  })
}

export function readProjectSecrets(
  target: InfisicalTarget,
  root: string,
  options: ProjectSecretsOptions = {}
): SecretsResult {
  const runner = options.runner ?? runCommand
  const env = options.env ?? process.env
  const machineIdentity = hasMachineIdentity(env)
  const project = readProjectToken(root, runner)

  if (!project.ok) {
    return { ok: false, reason: project.reason }
  }

  if (!infisicalAvailable(runner)) {
    return MISSING_CLI
  }

  if (project.token) {
    const fromFile = exportSecrets(target, runner, {
      token: project.token,
      source: "file",
    })

    if (fromFile.ok || !machineIdentity) {
      return fromFile
    }
  }

  if (machineIdentity) {
    return readWithMachineIdentity(target, runner, env)
  }

  if (!hasLoginSession(options.home)) {
    return {
      ok: false,
      reason: `aucun accès à Infisical sur ce poste : ni ${TOKEN_FILE}, ni identité machine (${MACHINE_IDENTITY_KEYS.join(", ")}), ni session. Lance \`infisical login\`, ou définis l'identité machine.`,
    }
  }

  return exportSecrets(target, runner)
}
