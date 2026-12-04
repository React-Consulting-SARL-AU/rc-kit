import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { ConfigError, loadConfig } from "./config"
import {
  hasLfAttributes,
  isPortableImport,
  KIT_DIR_NAME,
  KIT_LINK_SPEC,
  RULES_IMPORT,
  resolveImport,
  rulesImportsOf,
  sameDirectory,
} from "./kit-link"
import { kitVersionError } from "./kit-version"
import type { Runner } from "./process"
import { dependenciesOf, readPackageJson } from "./workspace"

export const MIN_BUN_VERSION = "1.4.4"

export type DoctorStatus = "ok" | "warn" | "fail"

export interface DoctorCheck {
  status: DoctorStatus
  label: string
  detail?: string
}

export interface DoctorInput {
  root: string
  kitRoot: string
  kitVersion: string
  bunVersion: string
  runner: Runner
  which: (command: string) => string | null
  fetch?: boolean
}

function ok(label: string, detail?: string): DoctorCheck {
  return { status: "ok", label, detail }
}

function warn(label: string, detail: string): DoctorCheck {
  return { status: "warn", label, detail }
}

function fail(label: string, detail: string): DoctorCheck {
  return { status: "fail", label, detail }
}

function readText(path: string): string | null {
  return existsSync(path) ? readFileSync(path, "utf8") : null
}

function bunCheck(input: DoctorInput): DoctorCheck {
  const label = `Bun ${MIN_BUN_VERSION} ou plus`

  return Bun.semver.satisfies(input.bunVersion, `>=${MIN_BUN_VERSION}`)
    ? ok(label, input.bunVersion)
    : fail(label, `Bun ${input.bunVersion} : lance « bun upgrade ».`)
}

function placementCheck(input: DoctorInput): DoctorCheck {
  const expected = join(dirname(input.root), KIT_DIR_NAME)
  const label = `rc-kit cloné à côté du projet (${expected})`

  if (sameDirectory(expected, input.kitRoot)) {
    return ok(label)
  }

  return existsSync(expected)
    ? fail(
        label,
        `rc tourne depuis ${input.kitRoot}, pas depuis ${expected} : relance « bun install » à la racine du projet.`
      )
    : fail(
        label,
        `${expected} absent : clone React-Consulting-SARL-AU/rc-kit sous le nom ${KIT_DIR_NAME} dans ${dirname(input.root)}.`
      )
}

function dependencyChecks(input: DoctorInput): DoctorCheck[] {
  const pkg = readPackageJson(input.root)

  if (!pkg) {
    return [fail("package.json racine", `absent de ${input.root}`)]
  }

  const spec = dependenciesOf(pkg)["@rc/kit"]
  const linked = join(input.root, "node_modules", "@rc", "kit")

  return [
    spec === KIT_LINK_SPEC
      ? ok(`@rc/kit en ${KIT_LINK_SPEC}`)
      : fail(
          `@rc/kit en ${KIT_LINK_SPEC}`,
          spec
            ? `package.json déclare « ${spec} » : remplace-le par « ${KIT_LINK_SPEC} » puis « bun install ».`
            : `@rc/kit absent : ajoute "@rc/kit": "${KIT_LINK_SPEC}" aux devDependencies puis « bun install ».`
        ),
    sameDirectory(linked, input.kitRoot)
      ? ok("node_modules/@rc/kit pointe sur le clone")
      : fail(
          "node_modules/@rc/kit pointe sur le clone",
          existsSync(linked)
            ? `${linked} n'est pas un lien vers ${input.kitRoot} : relance « bun install ».`
            : `${linked} absent : lance « bun install ».`
        ),
  ]
}

function configChecks(input: DoctorInput): DoctorCheck[] {
  try {
    const { config } = loadConfig({ root: input.root })
    const versionError = kitVersionError(
      config.kit,
      input.kitVersion,
      input.kitRoot
    )

    if (!config.kit) {
      return [
        ok("rc.config.json valide"),
        warn(
          "version de rc-kit déclarée",
          `ajoute "kit": ">=${input.kitVersion}" à rc.config.json pour refuser un clone trop ancien.`
        ),
      ]
    }

    return [
      ok("rc.config.json valide"),
      versionError
        ? fail(`rc-kit ${config.kit}`, versionError)
        : ok(`rc-kit ${config.kit}`, input.kitVersion),
    ]
  } catch (error) {
    const details =
      error instanceof ConfigError
        ? [error.message, ...error.details].join(" ")
        : String(error)

    return [fail("rc.config.json valide", details)]
  }
}

function rulesCheck(input: DoctorInput): DoctorCheck {
  const label = "règles communes importées par un chemin relatif"
  const files = ["CLAUDE.md", "AGENTS.md"]
    .map((name) => ({ name, text: readText(join(input.root, name)) }))
    .filter((file) => file.text !== null)
  const imports = files.flatMap((file) =>
    rulesImportsOf(file.text ?? "").map((spec) => ({ file: file.name, spec }))
  )

  if (imports.length === 0) {
    return fail(
      label,
      `ni CLAUDE.md ni AGENTS.md n'importe les règles : ajoute « ${RULES_IMPORT} » en première ligne.`
    )
  }

  const problems = imports.flatMap(({ file, spec }) => {
    if (!isPortableImport(spec)) {
      return [
        `${file} : « @${spec} » dépend du poste, remplace-le par « ${RULES_IMPORT} »`,
      ]
    }

    return existsSync(resolveImport(spec, input.root))
      ? []
      : [`${file} : « @${spec} » ne mène à aucun fichier`]
  })

  return problems.length === 0 ? ok(label) : fail(label, problems.join(" ; "))
}

function gitattributesCheck(input: DoctorInput): DoctorCheck {
  const label = ".gitattributes impose les fins de ligne LF"

  return hasLfAttributes(readText(join(input.root, ".gitattributes")))
    ? ok(label)
    : fail(
        label,
        "ajoute « * text=auto eol=lf » à .gitattributes (sinon Git sous Windows extrait en CRLF et vp fmt --check échoue)."
      )
}

function infisicalCheck(input: DoctorInput): DoctorCheck {
  const label = "CLI Infisical (infisical)"

  if (!input.which("infisical")) {
    return warn(
      label,
      "infisical introuvable (brew install infisical/get-cli/infisical) : rc op:sync garde les fichiers locaux tels quels, rc secrets:push ne marchera pas."
    )
  }

  return input.runner(["infisical", "login", "status"]).exitCode === 0
    ? ok(label)
    : warn(label, "pas de session Infisical : lance « infisical login ».")
}

function usesNeon(root: string): boolean {
  try {
    return loadConfig({ root }).config.database?.provider === "neon"
  } catch {
    return false
  }
}

function neonctlChecks(input: DoctorInput): DoctorCheck[] {
  if (!usesNeon(input.root)) {
    return []
  }

  const label = "CLI Neon (neonctl)"

  if (!input.which("neonctl")) {
    return [
      warn(
        label,
        "neonctl introuvable (bun install -g neonctl) : rc db:env ne peut pas écrire les chaînes de dev."
      ),
    ]
  }

  return [
    input.runner(["neonctl", "me", "-o", "json"], { env: { BROWSER: "true" } })
      .exitCode === 0
      ? ok(label)
      : warn(label, "pas de session neonctl : lance « neonctl auth »."),
  ]
}

function freshnessCheck(input: DoctorInput): DoctorCheck {
  const label = "rc-kit à jour avec GitHub"
  const git = (args: string[]) =>
    input.runner(["git", "-C", input.kitRoot, ...args])

  if (input.fetch && git(["fetch", "--quiet"]).exitCode !== 0) {
    return warn(label, "git fetch a échoué : vérifie l'accès au dépôt.")
  }

  const counts = git([
    "rev-list",
    "--left-right",
    "--count",
    "HEAD...@{upstream}",
  ])

  if (counts.exitCode !== 0) {
    return warn(label, "la branche de rc-kit ne suit aucune branche distante.")
  }

  const [, behind = "0"] = counts.stdout.trim().split(/\s+/)

  return behind === "0"
    ? ok(
        label,
        input.fetch
          ? undefined
          : "selon le dernier fetch (--fetch pour vérifier)"
      )
    : warn(
        label,
        `${behind} commit(s) de retard : lance « git pull » dans ${input.kitRoot}.`
      )
}

export function runDoctor(input: DoctorInput): DoctorCheck[] {
  return [
    bunCheck(input),
    placementCheck(input),
    ...dependencyChecks(input),
    ...configChecks(input),
    rulesCheck(input),
    gitattributesCheck(input),
    infisicalCheck(input),
    ...neonctlChecks(input),
    freshnessCheck(input),
  ]
}

const MARKS: Record<DoctorStatus, string> = {
  ok: "✓",
  warn: "!",
  fail: "✗",
}

export function formatDoctor(checks: readonly DoctorCheck[]): string {
  return `${checks
    .map((check) =>
      [`${MARKS[check.status]} ${check.label}`, check.detail]
        .filter(Boolean)
        .join(" : ")
    )
    .join("\n")}\n`
}
