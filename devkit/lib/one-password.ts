import type { OpTarget } from "./config"
import { type Runner, runCommand } from "./process"

const FIELD_LABEL_RE = /^[A-Z][A-Z0-9_]*$/

export type NoteResult =
  | { ok: true; values: Record<string, string> }
  | { ok: false; reason: string }

interface OpField {
  label?: string
  value?: unknown
  purpose?: string
}

export function parseItemFields(json: string): Record<string, string> {
  const item = JSON.parse(json) as { fields?: OpField[] }
  const values: Record<string, string> = {}

  for (const field of item.fields ?? []) {
    if (
      field.purpose === "NOTES" ||
      !field.label ||
      !FIELD_LABEL_RE.test(field.label) ||
      typeof field.value !== "string" ||
      field.value === ""
    ) {
      continue
    }

    values[field.label] = field.value
  }

  return values
}

export function opAvailable(runner: Runner = runCommand): boolean {
  return runner(["op", "--version"]).exitCode === 0
}

export function readNote(
  target: OpTarget,
  runner: Runner = runCommand
): NoteResult {
  if (!opAvailable(runner)) {
    return {
      ok: false,
      reason:
        "la CLI 1Password (`op`) est introuvable. Installe-la et active l'intégration dans l'app 1Password (Réglages → Développeur).",
    }
  }

  const result = runner([
    "op",
    "item",
    "get",
    target.item,
    "--vault",
    target.vault,
    "--format",
    "json",
    "--reveal",
  ])

  if (result.exitCode !== 0) {
    return {
      ok: false,
      reason: `impossible de lire la note « ${target.item} » du coffre « ${target.vault} » (session fermée ? lance \`op signin\`).\n  ${result.stderr.trim() || "erreur inconnue"}`,
    }
  }

  try {
    return { ok: true, values: parseItemFields(result.stdout) }
  } catch {
    return {
      ok: false,
      reason: `réponse illisible de \`op item get ${target.item}\`.`,
    }
  }
}
