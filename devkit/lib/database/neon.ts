import type { NeonDatabaseConfig } from "../config"
import type { Runner } from "../process"

export const STAGING_BRANCH = "main"
export const DEVELOPMENT_BRANCH = "development"
export const FEATURE_BRANCH_PREFIX = "feature"
export const DEFAULT_FEATURE_TTL_DAYS = 14

// An archived branch wakes on its first connection: it never turns "ready" on its own.
const USABLE_BRANCH_STATES = new Set(["ready", "archived"])
const NEONCTL_ENV = { BROWSER: "true" }
const DAY_MS = 24 * 60 * 60 * 1000
const POOLER_SUFFIX_RE = /-pooler$/
const UNSAFE_SLUG_CHARS_RE = /[^a-z0-9-]+/g
const REPEATED_DASH_RE = /-+/g
const BOUNDARY_DASH_RE = /^-|-$/g

export interface NeonProject {
  id: string
  name: string
}

export interface NeonBranch {
  name: string
  current_state: string
  default?: boolean
}

export interface NeonConnection {
  pooled: string
  direct: string
}

export interface DevBranchTarget {
  branch: string
  disposable: boolean
}

export function devProjectName(neon: NeonDatabaseConfig): string {
  return neon.devProjectName ?? `${neon.production.projectName}-dev`
}

export function slugifyBranch(branch: string): string {
  const slug = branch
    .toLowerCase()
    .replace(UNSAFE_SLUG_CHARS_RE, "-")
    .replace(REPEATED_DASH_RE, "-")
    .replace(BOUNDARY_DASH_RE, "")

  if (!slug) {
    throw new Error(
      `Impossible de dériver un nom de branche Neon de « ${branch} ».`
    )
  }

  return slug
}

export function devBranchForGitBranch(gitBranch: string): DevBranchTarget {
  if (gitBranch === "main" || gitBranch === "master") {
    return { branch: DEVELOPMENT_BRANCH, disposable: false }
  }

  return {
    branch: `${FEATURE_BRANCH_PREFIX}/${slugifyBranch(gitBranch)}`,
    disposable: true,
  }
}

export function neonEndpointId(connectionString: string): string | null {
  let host: string

  try {
    host = new URL(connectionString).hostname
  } catch {
    return null
  }

  if (!host.endsWith(".neon.tech")) {
    return null
  }

  const [endpoint] = host.split(".")

  return endpoint ? endpoint.replace(POOLER_SUFFIX_RE, "") : null
}

export function directConnectionString(url: string): string {
  return url.replace("-pooler.", ".")
}

export class NeonCli {
  private readonly runner: Runner

  constructor(runner: Runner) {
    this.runner = runner
  }

  private text(args: string[]): string {
    const result = this.runner(["neonctl", ...args], { env: NEONCTL_ENV })

    if (result.exitCode !== 0) {
      throw new Error(
        `« neonctl ${args.join(" ")} » a échoué :\n${(result.stderr || result.stdout).trim()}`
      )
    }

    return result.stdout.trim()
  }

  private json<T>(args: string[]): T {
    return JSON.parse(this.text([...args, "-o", "json"])) as T
  }

  available(): boolean {
    return (
      this.runner(["neonctl", "--version"], { env: NEONCTL_ENV }).exitCode === 0
    )
  }

  authenticated(): boolean {
    return (
      this.runner(["neonctl", "me", "-o", "json"], { env: NEONCTL_ENV })
        .exitCode === 0
    )
  }

  projects(): NeonProject[] {
    const parsed = this.json<NeonProject[] | { projects?: NeonProject[] }>([
      "projects",
      "list",
    ])

    return Array.isArray(parsed) ? parsed : (parsed.projects ?? [])
  }

  branches(projectId: string): NeonBranch[] {
    return this.json<NeonBranch[]>([
      "branches",
      "list",
      "--project-id",
      projectId,
    ])
  }

  createBranch(
    projectId: string,
    name: string,
    parent: string,
    expiresAt?: string
  ): void {
    this.text([
      "branches",
      "create",
      "--project-id",
      projectId,
      "--name",
      name,
      "--parent",
      parent,
      ...(expiresAt ? ["--expires-at", expiresAt] : []),
      "-o",
      "json",
    ])
  }

  deleteBranch(projectId: string, name: string): void {
    this.text(["branches", "delete", name, "--project-id", projectId])
  }

  connectionString(projectId: string, branch: string, pooled: boolean): string {
    return this.text([
      "connection-string",
      branch,
      "--project-id",
      projectId,
      ...(pooled ? ["--pooled"] : []),
    ])
  }

  connection(projectId: string, branch: string): NeonConnection {
    return {
      pooled: this.connectionString(projectId, branch, true),
      direct: this.connectionString(projectId, branch, false),
    }
  }
}

export function resolveDevProject(
  cli: NeonCli,
  neon: NeonDatabaseConfig
): NeonProject {
  const name = devProjectName(neon)
  const matches = cli.projects().filter((project) => project.name === name)

  if (matches.length !== 1) {
    throw new Error(
      matches.length === 0
        ? `Projet Neon de dev « ${name} » introuvable pour ce compte neonctl.`
        : `Plusieurs projets Neon s'appellent « ${name} » : renomme les doublons.`
    )
  }

  const [project] = matches as [NeonProject]

  if (
    project.id === neon.production.projectId ||
    project.name === neon.production.projectName
  ) {
    throw new Error(
      `Le projet de dev « ${name} » est le projet de production : le développement local ne vise jamais la production.`
    )
  }

  return project
}

export interface EnsureBranchOptions {
  ttlDays?: number
  now?: () => number
  log?: (line: string) => void
}

function ensureBranch(
  cli: NeonCli,
  projectId: string,
  existing: NeonBranch[],
  name: string,
  parent: string,
  log: (line: string) => void,
  expiresAt?: string
): void {
  if (existing.some((branch) => branch.name === name)) {
    log(`  · branche Neon ${name} réutilisée`)

    return
  }

  cli.createBranch(projectId, name, parent, expiresAt)
  log(`  ✓ branche Neon ${name} créée depuis ${parent}`)
}

export function ensureDevBranch(
  cli: NeonCli,
  projectId: string,
  target: DevBranchTarget,
  options: EnsureBranchOptions = {}
): void {
  const log = options.log ?? console.log
  const branches = cli.branches(projectId)
  const root = branches.find((branch) => branch.default)?.name ?? STAGING_BRANCH

  ensureBranch(cli, projectId, branches, DEVELOPMENT_BRANCH, root, log)

  if (!target.disposable) {
    return
  }

  const ttlDays = options.ttlDays ?? DEFAULT_FEATURE_TTL_DAYS
  const expiresAt = new Date(
    (options.now ?? Date.now)() + ttlDays * DAY_MS
  ).toISOString()

  ensureBranch(
    cli,
    projectId,
    branches,
    target.branch,
    DEVELOPMENT_BRANCH,
    log,
    expiresAt
  )
}

export interface WaitOptions {
  timeoutMs?: number
  pollMs?: number
  now?: () => number
  sleep?: (ms: number) => void
}

export function waitForBranch(
  cli: NeonCli,
  projectId: string,
  name: string,
  options: WaitOptions = {}
): void {
  const now = options.now ?? Date.now
  const sleep = options.sleep ?? Bun.sleepSync
  const deadline = now() + (options.timeoutMs ?? 120_000)

  while (now() < deadline) {
    const branch = cli.branches(projectId).find((item) => item.name === name)

    if (branch && USABLE_BRANCH_STATES.has(branch.current_state)) {
      return
    }

    sleep(options.pollMs ?? 3000)
  }

  throw new Error(`Délai dépassé en attendant la branche Neon ${name}.`)
}

export function productionConnection(
  cli: NeonCli,
  neon: NeonDatabaseConfig
): string {
  const { projectId, endpointId } = neon.production
  const url = cli.connectionString(projectId, STAGING_BRANCH, false)
  const actual = neonEndpointId(url)

  if (endpointId && actual !== endpointId) {
    throw new Error(
      `La branche main du projet de production répond sur « ${actual ?? "un hôte non Neon"} », pas sur le compute attendu « ${endpointId} » : vérifie database.neon.production.endpointId.`
    )
  }

  return url
}

export function localGuardErrors(
  env: ReadonlyMap<string, string>,
  neon: NeonDatabaseConfig
): string[] {
  const errors: string[] = []
  const { production } = neon

  if (env.get("APP_ENV") !== "local") {
    errors.push(
      `APP_ENV vaut « ${env.get("APP_ENV") ?? "absent"} » au lieu de « local ».`
    )
  }

  if (!env.get("DATABASE_URL")) {
    errors.push("DATABASE_URL est absente.")
  }

  if (env.get("NEON_BRANCH") === STAGING_BRANCH) {
    errors.push(
      `NEON_BRANCH vaut « ${STAGING_BRANCH} », la branche réservée à la préproduction.`
    )
  }

  if (
    env.get("NEON_PROJECT_ID") === production.projectId ||
    env.get("NEON_PROJECT_NAME") === production.projectName
  ) {
    errors.push("le projet Neon visé est celui de PRODUCTION.")
  }

  const endpoints = [env.get("DATABASE_URL"), env.get("DATABASE_URL_UNPOOLED")]
    .map((url) => (url ? neonEndpointId(url) : null))
    .filter(Boolean)

  if (production.endpointId && endpoints.includes(production.endpointId)) {
    errors.push("DATABASE_URL pointe sur le compute de PRODUCTION.")
  }

  return errors
}
