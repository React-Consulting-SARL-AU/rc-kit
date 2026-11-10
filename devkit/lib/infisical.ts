import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import type { InfisicalTarget } from "./config"
import { type Runner, runCommand } from "./process"

const KEY_RE = /^[A-Z][A-Z0-9_]*$/

export const TOKEN_FILE = ".infisical-token"

export type SecretsResult =
  | { ok: true; values: Record<string, string> }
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

export function readSecrets(
  target: InfisicalTarget,
  runner: Runner = runCommand,
  token?: string
): SecretsResult {
  if (!infisicalAvailable(runner)) {
    return {
      ok: false,
      reason:
        "la CLI Infisical (`infisical`) est introuvable. Installe-la avec `brew install infisical/get-cli/infisical` (ou la méthode de ton système), puis lance `infisical login`.",
    }
  }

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
    { input: "", env: token ? { INFISICAL_TOKEN: token } : undefined }
  )

  if (result.exitCode !== 0) {
    return {
      ok: false,
      reason: `impossible de lire les secrets de l'environnement « ${target.environment} » du projet Infisical ${target.projectId} (${token ? `jeton de ${TOKEN_FILE} refusé, expiré ou sans accès à cet environnement` : "session fermée ? lance `infisical login`"}).\n  ${result.stderr.trim() || "erreur inconnue"}`,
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

export function readProjectSecrets(
  target: InfisicalTarget,
  root: string,
  runner: Runner = runCommand
): SecretsResult {
  const project = readProjectToken(root, runner)

  if (!project.ok) {
    return { ok: false, reason: project.reason }
  }

  return readSecrets(target, runner, project.token)
}
