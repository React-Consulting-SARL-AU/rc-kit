import type { InfisicalTarget } from "./config"
import { type Runner, runCommand } from "./process"

const KEY_RE = /^[A-Z][A-Z0-9_]*$/

export type SecretsResult =
  | { ok: true; values: Record<string, string> }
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

export function readSecrets(
  target: InfisicalTarget,
  runner: Runner = runCommand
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
    { input: "" }
  )

  if (result.exitCode !== 0) {
    return {
      ok: false,
      reason: `impossible de lire les secrets de l'environnement « ${target.environment} » du projet Infisical ${target.projectId} (session fermée ? lance \`infisical login\`).\n  ${result.stderr.trim() || "erreur inconnue"}`,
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
