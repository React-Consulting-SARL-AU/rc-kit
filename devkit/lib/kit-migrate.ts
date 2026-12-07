import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { basename, join, relative } from "node:path"

import { parseJsonc } from "./jsonc"
import {
  isPortableImport,
  KIT_PACKAGE,
  KIT_RULES_PATH,
  KIT_SCHEMA_PATH,
  LEGACY_KIT_PACKAGE,
  RULES_IMPORT,
  rulesImportsOf,
  toPosixPath,
} from "./kit-package"
import { listWorkspaces } from "./workspace"

export interface MigrationChange {
  file: string
  action: "modifié" | "supprimé"
  detail: string
}

export interface MigrationResult {
  changes: MigrationChange[]
  manual: string[]
}

export interface MigrationInput {
  root: string
  kitVersion: string
  dryRun?: boolean
}

const LEGACY_IMPORT_RE = /@rc\/kit(?![\w-])/g
const LEGACY_SCRIPTS = {
  bootstrap: "scripts/ensure-rc-kit.ts",
  ciOnly: "scripts/on-workers-ci.ts",
  sourcemaps: "scripts/upload-sourcemaps.ts",
  commitSha: "scripts/build-commit-sha.ts",
  publicEnv: "scripts/deployed-public-env.ts",
}
const SCRIPT_REWRITES: [RegExp, string][] = [
  [/bun (?:\.\.\/)*scripts\/on-workers-ci\.ts/g, "rc ci:only"],
  [/bun (?:\.\.\/)*scripts\/upload-sourcemaps\.ts/g, "rc sentry:sourcemaps"],
  [/bun (?:\.\.\/)*scripts\/(?:lib\/)?build-commit-sha\.ts/g, "rc build:sha"],
  [/\brc op:sync\b/g, "rc secrets:pull"],
]
const BUILD_IMPORT_RE =
  /(["'])(?:\.\.?\/)+scripts\/(?:lib\/)?(?:build-commit-sha|deployed-public-env)(?:\.ts)?\1/g
const TOOL_CONFIGS = ["biome.json", "biome.jsonc", "tsconfig.json"]
const TOOL_IGNORE_ENTRY_RE = /"!(?:\.\/)?scripts\/[^"]+"/g
const SOURCE_EXTENSIONS = /\.(?:[cm]?[jt]sx?|astro|vue|svelte|jsonc)$/
const DOC_EXTENSIONS = /\.mdx?$|\.example$/
const STALE_DOC_RE =
  /_rc-kit|@rc\/kit(?![\w-])|ensure-rc-kit|\bop:sync\b|(?<![\w-])upload-sourcemaps|on-workers-ci/
const SKIPPED_DIRS = new Set([
  "node_modules",
  ".git",
  ".turbo",
  ".wrangler",
  "dist",
  ".output",
  ".tanstack",
  ".astro",
  "generated",
])
const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
] as const

const LEGACY_SECRETS_SCRIPT = "op:sync"
const SECRETS_SCRIPT = "secrets:pull"
const LEGACY_SECRETS_LITERAL_RE = /(["'`])op:sync\1/g
const LEGACY_SECRETS_COMMAND_RE = /\b(rc|run) op:sync\b/g
const SOURCEMAPS_PROJECT_RE = /rc sentry:sourcemaps --project (\S+)/g
const LEGACY_SENTRY_ORG_RE = /SENTRY_ORG\s*\?\?\s*["']([^"']+)["']/

type Manifest = Record<string, unknown> & {
  scripts?: Record<string, string>
  workspaces?: { catalog?: Record<string, string> } | string[]
}

class Migration {
  readonly changes: MigrationChange[] = []
  readonly manual: string[] = []
  readonly sentryProjects: Record<string, string> = {}
  readonly root: string
  readonly dryRun: boolean

  constructor(root: string, dryRun: boolean) {
    this.root = root
    this.dryRun = dryRun
  }

  rel(path: string): string {
    return toPosixPath(relative(this.root, path)) || "."
  }

  write(path: string, text: string, detail: string): void {
    if (!this.dryRun) {
      writeFileSync(path, text)
    }

    this.changes.push({ file: this.rel(path), action: "modifié", detail })
  }

  remove(path: string, detail: string): void {
    if (!this.dryRun) {
      rmSync(path, { force: true })
    }

    this.changes.push({ file: this.rel(path), action: "supprimé", detail })
  }
}

function isNestedCheckout(path: string): boolean {
  return existsSync(join(path, ".git"))
}

function sourceFiles(
  dir: string,
  extensions = SOURCE_EXTENSIONS,
  files: string[] = []
): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIPPED_DIRS.has(entry)) {
      continue
    }

    const path = join(dir, entry)

    if (statSync(path).isDirectory()) {
      if (entry.startsWith(".") || isNestedCheckout(path)) {
        continue
      }

      sourceFiles(path, extensions, files)
    } else if (extensions.test(entry)) {
      files.push(path)
    }
  }

  return files
}

function rewriteDependencies(
  pkg: Manifest,
  spec: string,
  needsKit: boolean
): string[] {
  const notes: string[] = []

  for (const field of DEPENDENCY_FIELDS) {
    const deps = pkg[field] as Record<string, string> | undefined

    if (!deps) {
      continue
    }

    if (Object.hasOwn(deps, LEGACY_KIT_PACKAGE)) {
      delete deps[LEGACY_KIT_PACKAGE]
      deps[KIT_PACKAGE] = spec
      pkg[field] = Object.fromEntries(
        Object.entries(deps).toSorted(([a], [b]) => a.localeCompare(b))
      )
      notes.push(`${LEGACY_KIT_PACKAGE} → ${KIT_PACKAGE}@${spec}`)
    } else if (deps[KIT_PACKAGE]?.startsWith("link:")) {
      deps[KIT_PACKAGE] = spec
      notes.push(`${KIT_PACKAGE} : lien local → ${spec}`)
    }
  }

  const declared = DEPENDENCY_FIELDS.some(
    (field) => (pkg[field] as Record<string, string> | undefined)?.[KIT_PACKAGE]
  )

  if (needsKit && !declared) {
    pkg.devDependencies = Object.fromEntries(
      Object.entries({
        ...(pkg.devDependencies as Record<string, string> | undefined),
        [KIT_PACKAGE]: spec,
      }).toSorted(([a], [b]) => a.localeCompare(b))
    )
    notes.push(`${KIT_PACKAGE}@${spec} ajouté (installation filtrée)`)
  }

  return notes
}

function renameSecretsScript(scripts: Record<string, string>): string[] {
  if (!Object.hasOwn(scripts, LEGACY_SECRETS_SCRIPT)) {
    return []
  }

  const renamed = Object.fromEntries(
    Object.entries(scripts).map(([name, command]) => [
      name === LEGACY_SECRETS_SCRIPT && !Object.hasOwn(scripts, SECRETS_SCRIPT)
        ? SECRETS_SCRIPT
        : name,
      command.replaceAll(
        `run ${LEGACY_SECRETS_SCRIPT}`,
        `run ${SECRETS_SCRIPT}`
      ),
    ])
  )

  for (const name of Object.keys(scripts)) {
    delete scripts[name]
  }

  Object.assign(scripts, renamed)

  return [`script ${LEGACY_SECRETS_SCRIPT} → ${SECRETS_SCRIPT}`]
}

function sentryProjectsToApps(
  migration: Migration,
  scripts: Record<string, string>,
  app: string | undefined
): void {
  for (const [name, command] of Object.entries(scripts)) {
    scripts[name] = command.replace(SOURCEMAPS_PROJECT_RE, (match, slug) => {
      if (!app) {
        migration.manual.push(
          `script ${name} : --project ${slug} garde son projet Sentry, mais aucune app de rc.config.json ne pointe sur ce dossier ; déclare-la et passe à --app.`
        )
        return match
      }

      migration.sentryProjects[app] = slug
      return `rc sentry:sourcemaps --app ${app}`
    })
  }
}

function rewriteScripts(
  migration: Migration,
  pkg: Manifest,
  app: string | undefined
): string[] {
  const notes: string[] = []
  const scripts = pkg.scripts

  if (!scripts) {
    return notes
  }

  for (const hook of ["preinstall", "postinstall"]) {
    if (scripts[hook]?.includes("ensure-rc-kit")) {
      delete scripts[hook]
      notes.push(`script ${hook} retiré`)
    }
  }

  for (const [name, command] of Object.entries(scripts)) {
    let next = command

    for (const [pattern, replacement] of SCRIPT_REWRITES) {
      next = next.replace(pattern, replacement)
    }

    if (next !== command) {
      scripts[name] = next
      notes.push(`script ${name}`)
    }
  }

  sentryProjectsToApps(migration, scripts, app)
  const renamed = renameSecretsScript(scripts)

  if (renamed.length === 0) {
    return notes
  }

  return [
    ...notes.filter((note) => note !== `script ${LEGACY_SECRETS_SCRIPT}`),
    ...renamed,
  ]
}

function usesRc(pkg: Manifest): boolean {
  return Object.values(pkg.scripts ?? {}).some((command) =>
    /(?:^|&&|\s)rc\s/.test(command)
  )
}

function appsByPath(root: string): Map<string, string> {
  const file = join(root, "rc.config.json")

  if (!existsSync(file)) {
    return new Map()
  }

  const config = parseJsonc<{ apps?: Record<string, { path?: string }> }>(
    readFileSync(file, "utf8")
  )

  return new Map(
    Object.entries(config.apps ?? {}).flatMap(([name, app]) =>
      app.path ? [[toPosixPath(app.path).replace(/\/$/, ""), name]] : []
    )
  )
}

type ManifestDir = { dir: string; rel: string; installed: boolean }

// An app of rc.config.json outside the workspaces (a second Worker of a single-package project) runs from the root's install.
function manifestDirs(root: string): ManifestDir[] {
  const workspaces = listWorkspaces(root).map((workspace) => ({
    dir: workspace.dir,
    rel: workspace.rel,
    installed: true,
  }))
  const known = new Set(workspaces.map((workspace) => workspace.rel))
  const outsideApps = [...appsByPath(root).keys()]
    .filter((rel) => !known.has(rel) && rel !== "")
    .map((rel) => ({ dir: join(root, rel), rel, installed: false }))
    .filter((app) => existsSync(join(app.dir, "package.json")))

  return [...workspaces, ...outsideApps]
}

function migrateManifests(migration: Migration, spec: string): void {
  const apps = appsByPath(migration.root)

  for (const workspace of manifestDirs(migration.root)) {
    const file = join(workspace.dir, "package.json")
    const before = readFileSync(file, "utf8")
    const pkg = JSON.parse(before) as Manifest
    const scriptNotes = rewriteScripts(migration, pkg, apps.get(workspace.rel))
    const catalog = Array.isArray(pkg.workspaces)
      ? undefined
      : pkg.workspaces?.catalog
    const catalogNotes: string[] = []

    if (catalog && Object.hasOwn(catalog, LEGACY_KIT_PACKAGE)) {
      delete catalog[LEGACY_KIT_PACKAGE]
      catalog[KIT_PACKAGE] = spec
      catalogNotes.push(`catalog : ${KIT_PACKAGE}@${spec}`)
    }

    const dependencyNotes = rewriteDependencies(
      pkg,
      spec,
      workspace.installed && workspace.rel !== "." && usesRc(pkg)
    )
    const notes = [...dependencyNotes, ...catalogNotes, ...scriptNotes]

    if (notes.length > 0) {
      migration.write(
        file,
        `${JSON.stringify(pkg, null, 2)}\n`,
        notes.join(", ")
      )
    }
  }
}

function migrateSources(migration: Migration): void {
  for (const file of sourceFiles(migration.root)) {
    if (migration.rel(file) === LEGACY_SCRIPTS.bootstrap) {
      continue
    }

    const text = readFileSync(file, "utf8")
    const next = text
      .replace(LEGACY_IMPORT_RE, KIT_PACKAGE)
      .replace(BUILD_IMPORT_RE, `$1${KIT_PACKAGE}/build$1`)
      .replace(LEGACY_SECRETS_LITERAL_RE, `$1${SECRETS_SCRIPT}$1`)
      .replace(LEGACY_SECRETS_COMMAND_RE, `$1 ${SECRETS_SCRIPT}`)

    if (next !== text) {
      migration.write(file, next, `imports et appels vers ${KIT_PACKAGE}`)
    }
  }
}

function migrateAgentFiles(migration: Migration): void {
  for (const name of ["CLAUDE.md", "AGENTS.md"]) {
    const file = join(migration.root, name)

    if (!existsSync(file)) {
      continue
    }

    const text = readFileSync(file, "utf8")
    const stale = rulesImportsOf(text).filter(
      (spec) =>
        spec !== KIT_RULES_PATH &&
        (!isPortableImport(spec) || spec.endsWith("rules/index.md"))
    )
    let next = text

    for (const spec of stale) {
      next = next.replaceAll(`@${spec}`, RULES_IMPORT)
    }

    next = next
      .replace(LEGACY_IMPORT_RE, KIT_PACKAGE)
      .replace(LEGACY_SECRETS_COMMAND_RE, `$1 ${SECRETS_SCRIPT}`)

    if (next !== text) {
      migration.write(file, next, `règles importées par ${RULES_IMPORT}`)
    }
  }
}

function migrateRcConfig(migration: Migration, kitVersion: string): void {
  const file = join(migration.root, "rc.config.json")

  if (!existsSync(file)) {
    migration.manual.push(
      "rc.config.json absent : crée-le (docs/rc-config.md du kit) avant de relancer rc audit."
    )
    return
  }

  const text = readFileSync(file, "utf8")
  const config = parseJsonc<Record<string, unknown>>(text)
  const range = `>=${kitVersion}`
  let next = text.replace(
    /("\$schema"\s*:\s*)"[^"]*"/,
    `$1"${KIT_SCHEMA_PATH}"`
  )

  if (!("$schema" in config)) {
    next = next.replace(/^\{/, `{\n  "$schema": "${KIT_SCHEMA_PATH}",`)
  }

  next =
    "kit" in config
      ? next.replace(/("kit"\s*:\s*)"[^"]*"/, `$1"${range}"`)
      : next.replace(/("\$schema"\s*:\s*"[^"]*",)/, `$1\n  "kit": "${range}",`)

  const withSentry = withSentryProjects(migration, config, next)
  const details = [`$schema du paquet, kit ${range}`]

  if (withSentry !== next) {
    details.push(
      `sentry.projects ${Object.keys(migration.sentryProjects).join(", ")}`
    )
  }

  if (withSentry !== text) {
    migration.write(file, withSentry, details.join(", "))
  }
}

function legacySentryOrg(root: string): string | null {
  const file = join(root, LEGACY_SCRIPTS.sourcemaps)

  if (!existsSync(file)) {
    return null
  }

  return readFileSync(file, "utf8").match(LEGACY_SENTRY_ORG_RE)?.[1] ?? null
}

function withSentryProjects(
  migration: Migration,
  config: Record<string, unknown>,
  text: string
): string {
  const projects = migration.sentryProjects

  if (Object.keys(projects).length === 0) {
    return text
  }

  const sentry = config.sentry as
    | { projects?: Record<string, string> }
    | undefined

  if (sentry) {
    const missing = Object.entries(projects).filter(
      ([app, slug]) => sentry.projects?.[app] !== slug
    )

    if (missing.length > 0) {
      migration.manual.push(
        `rc.config.json : ajoute à sentry.projects ${missing.map(([app, slug]) => `"${app}": "${slug}"`).join(", ")}.`
      )
    }

    return text
  }

  const org = legacySentryOrg(migration.root)

  if (!org) {
    migration.manual.push(
      `rc.config.json : ajoute "sentry": { "org": "<organisation>", "projects": ${JSON.stringify(projects)} }.`
    )
    return text
  }

  const block = JSON.stringify({ org, projects }, null, 2).replaceAll(
    "\n",
    "\n  "
  )

  return text.replace(/\s*\}\s*$/, `,\n  "sentry": ${block}\n}\n`)
}

function migratedText(file: string): string {
  const text = readFileSync(file, "utf8")

  if (file.endsWith("package.json")) {
    return SCRIPT_REWRITES.reduce(
      (next, [pattern, replacement]) => next.replace(pattern, replacement),
      text
    )
  }

  return text
    .replace(LEGACY_IMPORT_RE, KIT_PACKAGE)
    .replace(BUILD_IMPORT_RE, "")
}

function referencingFiles(root: string): string[] {
  return [
    ...sourceFiles(root),
    ...manifestDirs(root).map((workspace) =>
      join(workspace.dir, "package.json")
    ),
  ]
}

function stillUsedScripts(
  migration: Migration,
  candidates: string[]
): Set<string> {
  const texts = referencingFiles(migration.root).map((file) => ({
    rel: migration.rel(file),
    text: migratedText(file).replace(TOOL_IGNORE_ENTRY_RE, ""),
  }))
  const kept = new Set<string>()
  let changed = true

  while (changed) {
    changed = false

    for (const script of candidates) {
      const name = basename(script, ".ts")
      const used = texts.some(
        ({ rel, text }) =>
          (!candidates.includes(rel) || kept.has(rel)) &&
          (text.includes(`scripts/${name}`) ||
            (rel.startsWith("scripts/") && text.includes(`./${name}`)))
      )

      if (used && !kept.has(script)) {
        kept.add(script)
        changed = true
      }
    }
  }

  return kept
}

function removeLegacyScripts(migration: Migration): void {
  const bootstrap = join(migration.root, LEGACY_SCRIPTS.bootstrap)

  if (existsSync(bootstrap)) {
    migration.remove(bootstrap, "le kit vient du registre npm")
  }

  const replaced: Record<string, string> = {
    [LEGACY_SCRIPTS.ciOnly]: "remplacé par rc ci:only",
    [LEGACY_SCRIPTS.sourcemaps]: "remplacé par rc sentry:sourcemaps",
    [LEGACY_SCRIPTS.commitSha]: `remplacé par ${KIT_PACKAGE}/build`,
    [LEGACY_SCRIPTS.publicEnv]: `remplacé par ${KIT_PACKAGE}/build`,
  }
  const candidates = Object.keys(replaced).filter((script) =>
    existsSync(join(migration.root, script))
  )
  const kept = stillUsedScripts(migration, candidates)

  for (const script of candidates) {
    if (kept.has(script)) {
      migration.manual.push(
        `${script} est encore utilisé : remplace ses usages (${replaced[script]}), puis supprime-le.`
      )
    } else {
      migration.remove(join(migration.root, script), replaced[script] ?? "")
    }
  }

  const removed = [
    LEGACY_SCRIPTS.bootstrap,
    ...candidates.filter((script) => !kept.has(script)),
  ]

  dropToolEntries(migration, removed)
}

// Lint and TypeScript configs list the old scripts in their ignore lists: an entry for a removed file is dropped.
function dropToolEntries(migration: Migration, scripts: string[]): void {
  for (const name of TOOL_CONFIGS) {
    const file = join(migration.root, name)

    if (!existsSync(file)) {
      continue
    }

    const text = readFileSync(file, "utf8")
    const next = text
      .split("\n")
      .filter((line) => {
        const entry = line.trim().match(/^"!?(?:\.\/)?([^"]+)",?$/)?.[1]

        return !entry || !scripts.includes(entry)
      })
      .join("\n")
      .replace(/,(\s*\n\s*[\]}])/g, "$1")

    if (next !== text) {
      migration.write(
        file,
        next,
        "anciens scripts retirés des listes d'exclusion"
      )
    }
  }
}

function reportDocs(migration: Migration): void {
  const stale = sourceFiles(migration.root, DOC_EXTENSIONS)
    .map((file) => migration.rel(file))
    .filter(
      (rel) =>
        !["CLAUDE.md", "AGENTS.md"].includes(rel) &&
        STALE_DOC_RE.test(readFileSync(join(migration.root, rel), "utf8"))
    )

  if (stale.length > 0) {
    migration.manual.push(
      `Documentation qui décrit encore le clone voisin, op:sync ou les anciens scripts : ${stale.join(", ")}.`
    )
  }
}

function reportWorkflows(migration: Migration): void {
  const dir = join(migration.root, ".github")

  if (!existsSync(dir)) {
    return
  }

  for (const file of sourceFiles(dir, /\.ya?ml$/)) {
    const text = readFileSync(file, "utf8")

    if (/_rc-kit|\.rc-kit|RC_KIT_TOKEN|repository:\s*\S+\/rc-kit/.test(text)) {
      migration.manual.push(
        `${migration.rel(file)} : retire le checkout du kit, son déplacement et « bun install --cwd ../_rc-kit » ; reprends template/.github/workflows/ci.yml du kit.`
      )
    }
  }
}

export function migrateToKitPackage(input: MigrationInput): MigrationResult {
  const migration = new Migration(input.root, input.dryRun ?? false)
  const spec = `^${input.kitVersion}`

  migrateManifests(migration, spec)
  migrateSources(migration)
  migrateAgentFiles(migration)
  migrateRcConfig(migration, input.kitVersion)
  removeLegacyScripts(migration)
  reportWorkflows(migration)
  reportDocs(migration)

  migration.manual.push(
    "Workers Builds : retire RC_KIT_TOKEN des variables de build s'il y figure ; les commandes de build et de déploiement ne changent pas.",
    "bun install, puis bun run lint:fix, bun run lint, bun run check:types, bun run test et rc audit."
  )

  return { changes: migration.changes, manual: migration.manual }
}
