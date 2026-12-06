import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { ConfigError, loadConfig } from "./config"
import {
  hasLfAttributes,
  installedKitDir,
  isLocalSpec,
  isPortableImport,
  KIT_PACKAGE,
  LEGACY_KIT_PACKAGE,
  linkedKitTarget,
  RULES_IMPORT,
  resolveImport,
  rulesImportsOf,
} from "./kit-package"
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
  kitVersion: string
  bunVersion: string
  runner: Runner
  which: (command: string) => string | null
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

function dependencyChecks(input: DoctorInput): DoctorCheck[] {
  const pkg = readPackageJson(input.root)

  if (!pkg) {
    return [fail("package.json racine", `absent de ${input.root}`)]
  }

  const deps = dependenciesOf(pkg)
  const spec = deps[KIT_PACKAGE]
  const label = `${KIT_PACKAGE} dans les devDependencies`
  const checks: DoctorCheck[] = []

  if (deps[LEGACY_KIT_PACKAGE]) {
    checks.push(
      fail(
        `pas d'ancienne dépendance ${LEGACY_KIT_PACKAGE}`,
        `remplace « ${LEGACY_KIT_PACKAGE} » par « ${KIT_PACKAGE} » (version publiée) puis « bun install ».`
      )
    )
  }

  if (!spec) {
    checks.push(fail(label, `absent : lance « bun add -d ${KIT_PACKAGE} ».`))
  } else if (isLocalSpec(spec)) {
    checks.push(
      fail(
        label,
        `« ${spec} » ne marche que sur ce poste : déclare une version publiée (« bun add -d ${KIT_PACKAGE} ») et utilise « bun link ${KIT_PACKAGE} » pour tester un clone.`
      )
    )
  } else {
    checks.push(ok(label, spec))
  }

  return [...checks, installCheck(input)]
}

function installCheck(input: DoctorInput): DoctorCheck {
  const label = `${KIT_PACKAGE} installé`
  const linked = linkedKitTarget(input.root)

  if (linked) {
    return warn(
      label,
      `lié au clone ${linked} par bun link : « bun install --force » rétablit la version publiée.`
    )
  }

  return existsSync(join(installedKitDir(input.root), "package.json"))
    ? ok(label, input.kitVersion)
    : fail(label, "absent de node_modules : lance « bun install ».")
}

function configChecks(input: DoctorInput): DoctorCheck[] {
  try {
    const { config } = loadConfig({ root: input.root })
    const versionError = kitVersionError(config.kit, input.kitVersion)

    if (!config.kit) {
      return [
        ok("rc.config.json valide"),
        warn(
          "version du kit déclarée",
          `ajoute "kit": ">=${input.kitVersion}" à rc.config.json pour refuser une version installée trop ancienne.`
        ),
      ]
    }

    return [
      ok("rc.config.json valide"),
      versionError
        ? fail(`${KIT_PACKAGE} ${config.kit}`, versionError)
        : ok(`${KIT_PACKAGE} ${config.kit}`, input.kitVersion),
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
  const label = "règles communes importées depuis le paquet"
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
      : [
          `${file} : « @${spec} » ne mène à aucun fichier (lance « bun install », ou remplace-le par « ${RULES_IMPORT} »)`,
        ]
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
      "infisical introuvable (brew install infisical/get-cli/infisical) : rc secrets:pull garde les fichiers locaux tels quels, rc secrets:push ne marchera pas."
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

export function runDoctor(input: DoctorInput): DoctorCheck[] {
  return [
    bunCheck(input),
    ...dependencyChecks(input),
    ...configChecks(input),
    rulesCheck(input),
    gitattributesCheck(input),
    infisicalCheck(input),
    ...neonctlChecks(input),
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
