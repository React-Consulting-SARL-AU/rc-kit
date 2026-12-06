import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { basename, dirname, join, relative, resolve } from "node:path"

import { parseJsonc } from "./jsonc"
import { KIT_PACKAGE, KIT_SCHEMA_PATH, toPosixPath } from "./kit-package"
import { type Account, isAccount, isAccountId, isValidPrefix } from "./naming"
import type { Runner } from "./process"

export const TEMPLATE_TOKENS = {
  prefix: "tpl",
  scope: "@tpl/",
  slug: "rc-template",
  title: "RC Template",
  account: "example",
  accountId: "00000000000000000000000000000000",
}

const EXCLUDED_NAMES = new Set([
  "node_modules",
  ".turbo",
  ".wrangler",
  "dist",
  ".output",
  ".tanstack",
  ".astro",
  "bun.lock",
  ".git",
  ".DS_Store",
])

// npm drops every .gitignore from a published package, so the template ships it without the dot.
const RENAMED_FILES: Record<string, string> = { gitignore: ".gitignore" }
// npm drops symlinks too: the template's AGENTS.md (a link to CLAUDE.md) is rebuilt as a copy.
const MIRRORED_FILES: Record<string, string> = { "AGENTS.md": "CLAUDE.md" }

const LOCAL_SECRET_RE = /^(?:\.dev\.vars|\.env)(?:\..+)?$/
const SLUG_RE = /^[a-z][a-z0-9-]*$/
const PREFIX_TOKEN_RE = /(?<![A-Za-z0-9_])tpl-(?=[a-z0-9])/g
const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
] as const

export interface ScaffoldTokens {
  prefix: string
  slug: string
  title: string
  account: Account
  accountId: string
}

export interface ScaffoldOptions extends ScaffoldTokens {
  templateDir: string
  targetDir: string
  kitPath?: string
  kitSpec?: string
  kitVersion?: string
  sentryOrg?: string
}

export function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join(" ")
}

export function isExcluded(name: string): boolean {
  if (EXCLUDED_NAMES.has(name)) {
    return true
  }

  return LOCAL_SECRET_RE.test(name) && !name.endsWith(".example")
}

export function replaceTokens(text: string, tokens: ScaffoldTokens): string {
  return text
    .replaceAll(TEMPLATE_TOKENS.scope, `@${tokens.slug}/`)
    .replaceAll(TEMPLATE_TOKENS.slug, tokens.slug)
    .replaceAll(TEMPLATE_TOKENS.title, tokens.title)
    .replaceAll(TEMPLATE_TOKENS.accountId, tokens.accountId)
    .replace(PREFIX_TOKEN_RE, `${tokens.prefix}-`)
}

export function validateScaffold(options: ScaffoldOptions): string[] {
  const errors: string[] = []

  if (!SLUG_RE.test(options.slug)) {
    errors.push(
      `--name « ${options.slug} » : slug en minuscules et tirets attendu (ex. contoso-mode).`
    )
  }

  if (!isValidPrefix(options.prefix)) {
    errors.push(
      `--prefix « ${options.prefix} » : trois lettres minuscules attendues.`
    )
  } else if (options.prefix === TEMPLATE_TOKENS.prefix) {
    errors.push(`--prefix « tpl » est le jeton du modèle.`)
  }

  if (!isAccount(options.account)) {
    errors.push(
      `--account « ${String(options.account)} » : clé de l'entité propriétaire attendue, en minuscules et tirets (la même que dans les autres projets de l'entité).`
    )
  }

  if (!(options.kitSpec || options.kitPath || options.kitVersion)) {
    errors.push(
      `Version de ${KIT_PACKAGE} inconnue : passe --kit-spec ou --kit-path.`
    )
  }

  if (
    !isAccountId(options.accountId) ||
    options.accountId === TEMPLATE_TOKENS.accountId
  ) {
    errors.push(
      `--account-id « ${options.accountId} » : identifiant du compte Cloudflare attendu (32 caractères hexadécimaux, visible dans l'URL du tableau de bord).`
    )
  }

  if (!existsSync(options.templateDir)) {
    errors.push(`Modèle introuvable : ${options.templateDir}.`)
  }

  if (
    existsSync(options.targetDir) &&
    readdirSync(options.targetDir).length > 0
  ) {
    errors.push(`${options.targetDir} existe déjà et n'est pas vide.`)
  }

  return errors
}

function isBinary(buffer: Buffer): boolean {
  return buffer.subarray(0, 8000).includes(0)
}

function kitSpecFor(dir: string, options: ScaffoldOptions): string {
  if (options.kitSpec) {
    return options.kitSpec
  }

  if (options.kitPath) {
    return `link:${toPosixPath(relative(dir, resolve(options.kitPath))) || "."}`
  }

  return `^${options.kitVersion}`
}

function rewriteKitDependency(file: string, options: ScaffoldOptions): void {
  const pkg = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>
  let changed = false

  for (const field of DEPENDENCY_FIELDS) {
    const deps = pkg[field] as Record<string, string> | undefined

    if (deps && Object.hasOwn(deps, KIT_PACKAGE)) {
      deps[KIT_PACKAGE] = kitSpecFor(dirname(file), options)
      changed = true
    }
  }

  if (changed) {
    writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`)
  }
}

function rewriteRcConfig(file: string, options: ScaffoldOptions): void {
  const config = parseJsonc<Record<string, unknown>>(readFileSync(file, "utf8"))

  config.$schema = KIT_SCHEMA_PATH
  config.project = options.slug
  config.prefix = options.prefix
  config.account = options.account

  if (options.kitVersion) {
    config.kit = `>=${options.kitVersion}`
  }

  if (options.sentryOrg && config.sentry && typeof config.sentry === "object") {
    config.sentry = { ...config.sentry, org: options.sentryOrg }
  }

  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`)
}

function copyTree(
  source: string,
  target: string,
  options: ScaffoldOptions,
  written: string[]
): void {
  mkdirSync(target, { recursive: true })

  for (const entry of readdirSync(source)) {
    if (isExcluded(entry)) {
      continue
    }

    const from = join(source, entry)
    const to = join(
      target,
      RENAMED_FILES[entry] ?? replaceTokens(entry, options)
    )

    if (statSync(from).isDirectory()) {
      copyTree(from, to, options, written)
      continue
    }

    const buffer = readFileSync(from)

    if (isBinary(buffer)) {
      copyFileSync(from, to)
    } else {
      writeFileSync(to, replaceTokens(buffer.toString("utf8"), options))
    }

    written.push(to)
  }
}

function restoreMirroredFiles(targetDir: string, written: string[]): void {
  for (const [mirror, source] of Object.entries(MIRRORED_FILES)) {
    const to = join(targetDir, mirror)
    const from = join(targetDir, source)

    if (existsSync(to) || !existsSync(from)) {
      continue
    }

    copyFileSync(from, to)
    written.push(to)
  }
}

export function scaffold(options: ScaffoldOptions): string[] {
  const errors = validateScaffold(options)

  if (errors.length > 0) {
    throw new Error(errors.join("\n"))
  }

  const written: string[] = []

  copyTree(options.templateDir, options.targetDir, options, written)
  restoreMirroredFiles(options.targetDir, written)

  for (const file of written) {
    if (basename(file) === "package.json") {
      rewriteKitDependency(file, options)
    }
  }

  const rcConfig = join(options.targetDir, "rc.config.json")

  if (existsSync(rcConfig)) {
    rewriteRcConfig(rcConfig, options)
  }

  return written
}

export const FINISH_COMMANDS = [
  ["bun", "install"],
  ["bun", "run", "format"],
]

export interface FinishInput {
  targetDir: string
  install: boolean
  runner: Runner
  log?: (line: string) => void
}

export function finishProject(input: FinishInput): boolean {
  const log = input.log ?? console.log

  if (!input.install) {
    log(
      `À lancer dans ${input.targetDir} :\n${FINISH_COMMANDS.map((command) => `  ${command.join(" ")}`).join("\n")}`
    )
    return true
  }

  for (const command of FINISH_COMMANDS) {
    log(`$ ${command.join(" ")}`)

    if (
      input.runner(command, { cwd: input.targetDir, inherit: true })
        .exitCode !== 0
    ) {
      log(
        `\`${command.join(" ")}\` a échoué dans ${input.targetDir} : corrige puis relance-la.`
      )
      return false
    }
  }

  return true
}
