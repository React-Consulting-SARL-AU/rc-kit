import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import {
  ConfigError,
  type LoadedConfig,
  loadConfig,
  PLACEHOLDER_PROJECT_ID,
} from "./config"
import { parseJsonc } from "./jsonc"
import {
  GITATTRIBUTES,
  hasLfAttributes,
  isPortableImport,
  KIT_LINK_SPEC,
  RULES_IMPORT,
  rulesImportsOf,
} from "./kit-link"
import { kitVersionError } from "./kit-version"
import { TOKEN_FILE, isTokenFileTracked } from "./infisical"
import { TEMPLATE_DIR } from "./paths"
import { formatNamingViolation } from "./naming"
import { deployConfigForProject, namingForProject } from "./project-checks"
import {
  catalogOf,
  dependenciesOf,
  listWorkspaces,
  readPackageJson,
  type Workspace,
} from "./workspace"

export type CheckStatus = "pass" | "fail" | "warn" | "skip"

export interface AuditCheck {
  theme: string
  title: string
  status: CheckStatus
  details?: string[]
  fix?: string
}

export interface AuditInput {
  root: string
  config?: string
}

export { RULES_IMPORT }

export const THEMES = {
  config: "Configuration rc",
  agents: "Instructions des agents",
  tooling: "Outillage (lint, format, types)",
  database: "Base de données",
  ui: "Composants UI",
  scripts: "Scripts et secrets",
  cloudflare: "Cloudflare",
} as const

const DUPLICATE_SCRIPTS: { pattern: RegExp; command: string }[] = [
  { pattern: /^op-sync\.ts$/, command: "rc op:sync" },
  { pattern: /^op-env\.ts$/, command: "rc op:sync" },
  { pattern: /^op-push-secrets\.ts$/, command: "rc secrets:push <app> [env]" },
  { pattern: /^check-worker-secrets\.ts$/, command: "rc secrets:check [env]" },
  { pattern: /^deploy.*\.ts$/, command: "rc deploy <app|all> [env]" },
  { pattern: /^check-deploy-config\.ts$/, command: "rc check:deploy-config" },
]

interface Project {
  root: string
  workspaces: Workspace[]
  loaded?: LoadedConfig
  raw?: Record<string, unknown>
  configError?: string[]
  configPath: string
}

function check(
  theme: string,
  title: string,
  failures: string[],
  fix: string,
  status: CheckStatus = "fail"
): AuditCheck {
  return failures.length === 0
    ? { theme, title, status: "pass" }
    : { theme, title, status, details: failures, fix }
}

function skip(theme: string, title: string, reason: string): AuditCheck {
  return { theme, title, status: "skip", details: [reason] }
}

function depsMatching(
  project: Project,
  matches: (name: string) => boolean
): string[] {
  const found: string[] = []

  for (const workspace of project.workspaces) {
    const names = Object.keys(dependenciesOf(workspace.pkg)).filter(matches)

    if (names.length > 0) {
      found.push(
        `${workspace.rel === "." ? "" : `${workspace.rel}/`}package.json : ${names.join(", ")}`
      )
    }
  }

  const rootPkg = project.workspaces[0]?.pkg
  const catalog = rootPkg ? Object.keys(catalogOf(rootPkg)).filter(matches) : []

  if (catalog.length > 0) {
    found.push(`catalog racine : ${catalog.join(", ")}`)
  }

  return found
}

function readText(path: string): string | null {
  return existsSync(path) ? readFileSync(path, "utf8") : null
}

function configChecks(project: Project): AuditCheck[] {
  const theme = THEMES.config
  const rootPkg = project.workspaces[0]?.pkg
  const kit = rootPkg ? dependenciesOf(rootPkg)["@rc/kit"] : undefined

  return [
    check(
      theme,
      "rc.config.json présent et valide",
      project.configError ?? [],
      "Crée ou corrige rc.config.json à la racine selon docs/rc-config.md de rc-kit (project, prefix, account, apps, infisical, devEnvFiles) ; les erreurs listées nomment la clé en cause."
    ),
    check(
      theme,
      "rc.config.json à la racine du projet",
      project.configPath === join(project.root, "rc.config.json") ||
        project.configError
        ? []
        : [
            `lu depuis --config ${project.configPath}, absent de la racine du projet`,
          ],
      "Place rc.config.json à la racine du projet pour que rc le lise sans --config.",
      "warn"
    ),
    check(
      theme,
      "clé onePassword retirée de rc.config.json",
      project.raw && "onePassword" in project.raw
        ? ["onePassword présent"]
        : [],
      'Remplace la clé onePassword par "infisical": { "projectId": "<id du projet Infisical>" }, puis supprime onePassword.'
    ),
    infisicalProjectCheck(project),
    check(
      theme,
      "dépendance @rc/kit à la racine",
      kit ? [] : ["package.json racine : @rc/kit absent des dependencies"],
      `Ajoute "@rc/kit": "${KIT_LINK_SPEC}" aux devDependencies du package.json racine, puis bun install.`
    ),
    check(
      theme,
      `@rc/kit en ${KIT_LINK_SPEC}`,
      !kit || kit === KIT_LINK_SPEC
        ? []
        : [`package.json racine : @rc/kit vaut « ${kit} »`],
      `Remplace la valeur par "${KIT_LINK_SPEC}" (clone _rc-kit voisin, sur macOS, Linux et Windows), passe packageManager à bun@1.4.4 au moins, puis bun install.`
    ),
    ...kitVersionChecks(project),
    check(
      theme,
      "op.config.json supprimé",
      existsSync(join(project.root, "op.config.json"))
        ? ["op.config.json existe encore"]
        : [],
      "Supprime op.config.json une fois chaque clé présente comme clé de .env.example ou .dev.vars.example (ces listes de clés font foi) ; les valeurs sont dans le projet Infisical."
    ),
  ]
}

function infisicalProjectCheck(project: Project): AuditCheck {
  const theme = THEMES.config

  if (!project.loaded) {
    return skip(
      theme,
      "infisical.projectId renseigné",
      "nécessite un rc.config.json valide"
    )
  }

  return check(
    theme,
    "infisical.projectId renseigné",
    project.loaded.config.infisical.projectId === PLACEHOLDER_PROJECT_ID
      ? [
          "identifiant factice (zéros) : le projet Infisical n'est pas encore relié",
        ]
      : [],
    "Crée le projet Infisical du projet (environnements dev et prod) ou demande son identifiant à l'utilisateur, puis écris-le dans infisical.projectId de rc.config.json."
  )
}

function kitVersionChecks(project: Project): AuditCheck[] {
  const theme = THEMES.config

  if (!project.loaded) {
    return []
  }

  const range = project.loaded.config.kit
  const error = kitVersionError(range)

  return [
    check(
      theme,
      "version de rc-kit déclarée",
      range ? [] : ["rc.config.json : clé kit absente"],
      'Ajoute "kit": ">=<version du package.json de rc-kit>" à rc.config.json : rc refusera un clone plus ancien.',
      "warn"
    ),
    check(
      theme,
      "clone rc-kit assez récent",
      error ? [error] : [],
      "Lance git pull dans le clone _rc-kit."
    ),
  ]
}

function agentChecks(project: Project): AuditCheck[] {
  const theme = THEMES.agents
  const claude = readText(join(project.root, "CLAUDE.md"))

  if (claude === null) {
    return [
      check(
        theme,
        "CLAUDE.md importe les règles communes",
        ["CLAUDE.md absent à la racine"],
        `Crée CLAUDE.md avec la ligne \`${RULES_IMPORT}\` puis ce qui est propre au projet.`
      ),
    ]
  }

  const agents = /@AGENTS\.md\b/.test(claude)
    ? readText(join(project.root, "AGENTS.md"))
    : null
  const imports =
    claude.includes(RULES_IMPORT) || Boolean(agents?.includes(RULES_IMPORT))
  const nonPortable = rulesImportsOf(`${claude}\n${agents ?? ""}`).filter(
    (spec) => !isPortableImport(spec)
  )

  return [
    check(
      theme,
      "CLAUDE.md importe les règles communes",
      imports
        ? []
        : [
            agents === null
              ? `CLAUDE.md ne contient pas ${RULES_IMPORT}`
              : `ni CLAUDE.md ni AGENTS.md ne contient ${RULES_IMPORT}`,
          ],
      `Ajoute la ligne \`${RULES_IMPORT}\` en tête de CLAUDE.md et retire ce qui doublonne les règles communes.`
    ),
    check(
      theme,
      "import des règles par un chemin relatif",
      nonPortable.map((spec) => `@${spec} dépend du poste`),
      `Remplace l'import par \`${RULES_IMPORT}\` : il marche sur macOS, Linux et Windows quel que soit le dossier parent.`
    ),
  ]
}

function toolingChecks(project: Project): AuditCheck[] {
  const theme = THEMES.tooling
  const biomeFiles = project.workspaces.flatMap((workspace) =>
    ["biome.json", "biome.jsonc"]
      .filter((file) => existsSync(join(workspace.dir, file)))
      .map((file) =>
        workspace.rel === "." ? file : `${workspace.rel}/${file}`
      )
  )
  const biomeDeps = depsMatching(
    project,
    (name) => name === "@biomejs/biome" || name === "ultracite"
  )
  const rootPkg = project.workspaces[0]?.pkg
  const vitePlus = rootPkg
    ? Boolean(
        dependenciesOf(rootPkg)["vite-plus"] ?? catalogOf(rootPkg)["vite-plus"]
      )
    : false
  const viteConfig = readText(join(project.root, "vite.config.ts"))
  const vitePlusFailures = [
    ...(vitePlus ? [] : ["vite-plus absent des devDependencies racine"]),
    ...(viteConfig === null
      ? ["vite.config.ts absent à la racine"]
      : viteConfig.includes("@rc/kit/vite-plus")
        ? []
        : ["vite.config.ts n'utilise pas @rc/kit/vite-plus"]),
  ]

  return [
    check(
      theme,
      ".gitattributes impose les fins de ligne LF",
      hasLfAttributes(readText(join(project.root, ".gitattributes")))
        ? []
        : [".gitattributes absent ou sans eol=lf"],
      `Ajoute la ligne \`${GITATTRIBUTES.trim()}\` à .gitattributes, puis git add --renormalize . : Git sous Windows extrait sinon en CRLF et vp fmt --check échoue.`
    ),
    check(
      theme,
      "pas de Biome ni d'Ultracite",
      [...biomeDeps, ...biomeFiles],
      "Retire @biomejs/biome et ultracite des package.json, supprime biome.json(c), remplace les scripts lint/format par `vp lint && vp fmt --check` et `vp fmt`."
    ),
    check(
      theme,
      "Vite+ avec le preset @rc/kit/vite-plus",
      vitePlusFailures,
      'Ajoute vite-plus 1.4.0 (et "vite": "npm:@voidzero-dev/vite-plus-core@1.4.0" en catalog + overrides) à la racine, puis un vite.config.ts : `import { rcFmt, rcLint, staged } from "@rc/kit/vite-plus"` et `defineConfig({ staged, fmt: rcFmt(), lint: rcLint() })`.'
    ),
  ]
}

function databaseChecks(project: Project): AuditCheck[] {
  const theme = THEMES.database
  const drizzle = depsMatching(
    project,
    (name) => name === "drizzle-orm" || name === "drizzle-kit"
  )
  const db = project.workspaces.find(
    (workspace) => workspace.rel === "packages/db"
  )
  const prisma = db
    ? check(
        theme,
        "Prisma dans packages/db",
        ["prisma", "@prisma/client"]
          .filter((name) => !dependenciesOf(db.pkg)[name])
          .map((name) => `packages/db/package.json : ${name} absent`),
        "Ajoute prisma (devDependencies) et @prisma/client (+ @prisma/adapter-d1 pour D1) à packages/db, avec le schéma Prisma et les migrations SQL versionnées."
      )
    : skip(theme, "Prisma dans packages/db", "pas de workspace packages/db")

  return [
    check(
      theme,
      "pas de Drizzle",
      drizzle,
      "Migre le schéma vers Prisma (packages/db, @prisma/adapter-d1), garde les migrations SQL appliquées par Wrangler, puis retire drizzle-orm et drizzle-kit."
    ),
    prisma,
  ]
}

function uiWorkspaces(project: Project): Workspace[] {
  return project.workspaces.filter((workspace) =>
    existsSync(join(workspace.dir, "src", "components", "ui"))
  )
}

function hasRcRegistry(dir: string): boolean {
  const raw = readText(join(dir, "components.json"))

  if (raw === null) {
    return false
  }

  try {
    const parsed = JSON.parse(raw) as { registries?: Record<string, unknown> }

    return Boolean(parsed.registries?.["@rc"])
  } catch {
    return false
  }
}

function uiChecks(project: Project): AuditCheck[] {
  const theme = THEMES.ui
  const workspaces = uiWorkspaces(project)
  const forbidden = depsMatching(
    project,
    (name) =>
      name.startsWith("@floating-ui/") ||
      name.startsWith("@radix-ui/") ||
      name === "radix-ui"
  )
  const forbiddenCheck = check(
    theme,
    "pas de Radix ni de Floating UI",
    forbidden,
    "Remplace les primitives Radix / Floating UI par leurs équivalents @base-ui/react (registre @rc), puis retire ces dépendances."
  )

  if (workspaces.length === 0) {
    return [
      skip(
        theme,
        "@base-ui/react dans les workspaces avec components/ui",
        "aucun workspace n'a de src/components/ui"
      ),
      forbiddenCheck,
      skip(
        theme,
        "components.json déclare le registre @rc",
        "aucun workspace n'a de src/components/ui"
      ),
    ]
  }

  return [
    check(
      theme,
      "@base-ui/react dans les workspaces avec components/ui",
      workspaces
        .filter((workspace) => !dependenciesOf(workspace.pkg)["@base-ui/react"])
        .map(
          (workspace) => `${workspace.rel}/package.json : @base-ui/react absent`
        ),
      "Ajoute @base-ui/react aux dependencies du workspace et migre src/components/ui vers les composants du registre @rc."
    ),
    forbiddenCheck,
    check(
      theme,
      "components.json déclare le registre @rc",
      workspaces
        .filter((workspace) => !hasRcRegistry(workspace.dir))
        .map((workspace) =>
          existsSync(join(workspace.dir, "components.json"))
            ? `${workspace.rel}/components.json : pas de registre @rc`
            : `${workspace.rel}/components.json absent`
        ),
      'Ajoute à components.json : "registries": { "@rc": "http://localhost:4873/r/{name}.json" } (registre servi par bun --cwd=../_rc-kit/registry run serve, voir registry/README.md).'
    ),
  ]
}

function scriptChecks(project: Project): AuditCheck[] {
  const theme = THEMES.scripts
  const scriptsDir = join(project.root, "scripts")
  const files = existsSync(scriptsDir)
    ? [
        ...new Bun.Glob("*.ts").scanSync({ cwd: scriptsDir, onlyFiles: true }),
      ].toSorted()
    : []
  const duplicates = files.flatMap((file) => {
    const match = DUPLICATE_SCRIPTS.find((entry) => entry.pattern.test(file))

    return match && !file.endsWith(".test.ts")
      ? [`scripts/${file} → ${match.command}`]
      : []
  })
  const templates = [
    ...new Bun.Glob(".env.*.tpl").scanSync({
      cwd: project.root,
      onlyFiles: true,
      dot: true,
    }),
  ].toSorted()

  return [
    ...kitBootstrapChecks(project),
    ...tokenFileChecks(project),
    check(
      theme,
      "pas de script local qui doublonne rc",
      duplicates,
      "Supprime ces scripts (et leurs lib/tests) et fais pointer les scripts du package.json vers la commande rc indiquée."
    ),
    check(
      theme,
      "pas de gabarit d'ancien coffre (.env.*.tpl)",
      templates,
      "rc lit les secrets dans Infisical : supprime ces gabarits une fois chaque clé présente dans .env.example ou .dev.vars.example.",
      "warn"
    ),
  ]
}

function gitignoreEntries(root: string): string[] {
  const file = join(root, ".gitignore")

  return existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .map((line) => line.trim())
    : []
}

const KIT_BOOTSTRAP_SCRIPT = "scripts/ensure-rc-kit.ts"
const KIT_BOOTSTRAP_HOOKS: Record<string, string> = {
  preinstall: "bun scripts/ensure-rc-kit.ts",
  postinstall: "bun scripts/ensure-rc-kit.ts link",
}

function packageScripts(root: string): Record<string, string> {
  try {
    const manifest = JSON.parse(
      readFileSync(join(root, "package.json"), "utf8")
    ) as { scripts?: Record<string, string> }

    return manifest.scripts ?? {}
  } catch {
    return {}
  }
}

function kitBootstrapChecks(project: Project): AuditCheck[] {
  const theme = THEMES.scripts
  const local = join(project.root, KIT_BOOTSTRAP_SCRIPT)
  const expected = readFileSync(
    join(TEMPLATE_DIR, KIT_BOOTSTRAP_SCRIPT),
    "utf8"
  )
  const scripts = packageScripts(project.root)
  const failures: string[] = []

  if (!existsSync(local)) {
    failures.push(`${KIT_BOOTSTRAP_SCRIPT} absent`)
  } else if (readFileSync(local, "utf8") !== expected) {
    failures.push(`${KIT_BOOTSTRAP_SCRIPT} diffère du modèle`)
  }

  for (const [hook, command] of Object.entries(KIT_BOOTSTRAP_HOOKS)) {
    if (!scripts[hook]?.includes(command)) {
      failures.push(`package.json : « ${hook} » doit lancer ${command}`)
    }
  }

  return [
    check(
      theme,
      "clonage automatique de rc-kit à l'installation",
      failures,
      `Copie ${KIT_BOOTSTRAP_SCRIPT} depuis ../_rc-kit/template et reprends les scripts preinstall et postinstall de template/package.json.`,
      "warn"
    ),
  ]
}

const WORKERS_CI_SCRIPT = "scripts/on-workers-ci.ts"
const CLOUDFLARE_SCRIPTS = [
  "build:cloudflare",
  "deploy:cloudflare",
  "upload:cloudflare",
]

function workersBuildsChecks(project: Project): AuditCheck[] {
  const theme = THEMES.cloudflare
  const title =
    "scripts Workers Builds de chaque app (build, deploy, upload:cloudflare)"

  if (!project.loaded) {
    return [skip(theme, title, "rc.config.json absent ou invalide")]
  }

  const failures: string[] = []
  const local = join(project.root, WORKERS_CI_SCRIPT)
  const expected = readFileSync(join(TEMPLATE_DIR, WORKERS_CI_SCRIPT), "utf8")

  if (!existsSync(local)) {
    failures.push(`${WORKERS_CI_SCRIPT} absent`)
  } else if (readFileSync(local, "utf8") !== expected) {
    failures.push(`${WORKERS_CI_SCRIPT} diffère du modèle`)
  }

  for (const app of Object.values(project.loaded.config.apps)) {
    const scripts = packageScripts(join(project.root, app.path))
    const missing = CLOUDFLARE_SCRIPTS.filter((name) => !scripts[name])

    if (missing.length > 0) {
      failures.push(
        `${app.path}/package.json : ${missing.join(", ")} manquant(s)`
      )
    }
  }

  return [
    check(
      theme,
      title,
      failures,
      `Copie ${WORKERS_CI_SCRIPT} depuis ../_rc-kit/template et donne à chaque app les scripts build:cloudflare, deploy:cloudflare et upload:cloudflare : les commandes Workers Builds sont les mêmes partout (rules/cloudflare.md).`,
      "warn"
    ),
  ]
}

function tokenFileChecks(project: Project): AuditCheck[] {
  const theme = THEMES.scripts
  const ignored = gitignoreEntries(project.root).includes(TOKEN_FILE)
  const tracked = isTokenFileTracked(project.root)

  return [
    check(
      theme,
      `${TOKEN_FILE} ignoré par .gitignore`,
      ignored ? [] : [`ajoute la ligne ${TOKEN_FILE} à .gitignore`],
      "Le jeton Infisical ne doit jamais être commité : ajoute la ligne à .gitignore."
    ),
    check(
      theme,
      `${TOKEN_FILE} non suivi par git`,
      tracked ? [`${TOKEN_FILE} est suivi par git`] : [],
      `Retire-le de l'index (\`git rm --cached ${TOKEN_FILE}\`), puis ajoute-le à .gitignore.`
    ),
  ]
}

function cloudflareChecks(project: Project): AuditCheck[] {
  const theme = THEMES.cloudflare

  if (!project.loaded) {
    return [
      skip(
        theme,
        "nommage Cloudflare (rc check:naming)",
        "nécessite un rc.config.json valide"
      ),
      skip(
        theme,
        "environnements Wrangler complets (rc check:deploy-config)",
        "nécessite un rc.config.json valide"
      ),
    ]
  }

  const naming = namingForProject(project.loaded)
  const namingFailures = naming.flatMap((entry) =>
    entry.error
      ? [`${entry.file} : ${entry.error}`]
      : (entry.result?.violations ?? []).map(formatNamingViolation)
  )
  const deploy = deployConfigForProject(project.loaded, false)
  const deployFailures = deploy.flatMap((entry) =>
    entry.error
      ? [`${entry.file} : ${entry.error}`]
      : (entry.result?.errors ?? [])
  )
  const deployWarnings = deploy.flatMap((entry) => entry.result?.warnings ?? [])

  return [
    check(
      theme,
      "nommage Cloudflare (rc check:naming)",
      namingFailures,
      "Renomme ce qui peut l'être sans risque (ressources locales, Workers sans état) selon la suggestion ; déclare le reste dans naming.legacy de rc.config.json (skill cloudflare-naming)."
    ),
    check(
      theme,
      "environnements Wrangler complets (rc check:deploy-config)",
      deployFailures,
      "Déclare dans chaque env.<nom> les vars et bindings du niveau local (un environnement n'hérite de rien) et remplace les ids factices par ceux des ressources créées."
    ),
    check(
      theme,
      "cohérence local / déploiements (avertissements)",
      deployWarnings,
      "Déclare au niveau local (vide si optionnel) ce que les déploiements utilisent, et liste les secrets optionnels dans apps.<app>.optionalSecrets de rc.config.json.",
      "warn"
    ),
  ]
}

export function loadProject(input: AuditInput): Project {
  const workspaces = listWorkspaces(input.root)
  const fallback: Workspace[] =
    workspaces.length > 0
      ? workspaces
      : [{ dir: input.root, rel: ".", pkg: readPackageJson(input.root) ?? {} }]

  try {
    const loaded = loadConfig(input)

    return {
      root: input.root,
      workspaces: fallback,
      loaded,
      configPath: loaded.configPath,
      raw: rawConfigOf(loaded.configPath),
    }
  } catch (error) {
    const configError =
      error instanceof ConfigError
        ? [error.message, ...error.details]
        : [error instanceof Error ? error.message : String(error)]
    const configPath = input.config ?? join(input.root, "rc.config.json")

    return {
      root: input.root,
      workspaces: fallback,
      configError,
      configPath,
      raw: rawConfigOf(configPath),
    }
  }
}

function rawConfigOf(path: string): Record<string, unknown> | undefined {
  const text = readText(path)

  if (text === null) {
    return undefined
  }

  try {
    return parseJsonc<Record<string, unknown>>(text)
  } catch {
    return undefined
  }
}

export function runAudit(input: AuditInput): AuditCheck[] {
  const project = loadProject(input)

  return [
    ...configChecks(project),
    ...agentChecks(project),
    ...toolingChecks(project),
    ...databaseChecks(project),
    ...uiChecks(project),
    ...scriptChecks(project),
    ...cloudflareChecks(project),
    ...workersBuildsChecks(project),
  ]
}

export function auditFailed(checks: AuditCheck[]): boolean {
  return checks.some((entry) => entry.status === "fail")
}

function summary(checks: AuditCheck[]): string {
  const count = (status: CheckStatus) =>
    checks.filter((entry) => entry.status === status).length

  return `${count("fail")} en échec, ${count("warn")} avertissement(s), ${count("pass")} conforme(s), ${count("skip")} sans objet`
}

const MARKS: Record<CheckStatus, string> = {
  pass: "- [x]",
  fail: "- [ ]",
  warn: "- [ ] (avertissement)",
  skip: "- [x] (sans objet)",
}

function grouped(checks: AuditCheck[]): [string, AuditCheck[]][] {
  const groups = new Map<string, AuditCheck[]>()

  for (const entry of checks) {
    groups.set(entry.theme, [...(groups.get(entry.theme) ?? []), entry])
  }

  return [...groups]
}

export function formatAuditMarkdown(
  checks: AuditCheck[],
  meta: { project: string; root: string; date?: string }
): string {
  const lines = [
    `# Audit de conformité rc-kit : ${meta.project}`,
    "",
    `Projet : \`${meta.root}\`${meta.date ? ` · ${meta.date}` : ""}`,
    "",
    `**Résultat : ${summary(checks)}.**`,
  ]

  for (const [theme, entries] of grouped(checks)) {
    lines.push("", `## ${theme}`, "")

    for (const entry of entries) {
      lines.push(`${MARKS[entry.status]} ${entry.title}`)

      if (entry.status === "pass") {
        continue
      }

      for (const detail of entry.details ?? []) {
        lines.push(`  - ${detail}`)
      }

      if (entry.fix) {
        lines.push(`  - **Correctif :** ${entry.fix}`)
      }
    }
  }

  return `${lines.join("\n")}\n`
}

const TEXT_MARKS: Record<CheckStatus, string> = {
  pass: "OK  ",
  fail: "FAIL",
  warn: "WARN",
  skip: "--  ",
}

export function formatAuditText(
  checks: AuditCheck[],
  meta: { project: string }
): string {
  const lines = [`Audit rc-kit : ${meta.project} (${summary(checks)})`]

  for (const [theme, entries] of grouped(checks)) {
    lines.push("", theme)

    for (const entry of entries) {
      lines.push(`  ${TEXT_MARKS[entry.status]} ${entry.title}`)

      if (entry.status === "pass") {
        continue
      }

      for (const detail of entry.details ?? []) {
        lines.push(`         ${detail}`)
      }

      if (entry.fix) {
        lines.push(`         correctif : ${entry.fix}`)
      }
    }
  }

  return `${lines.join("\n")}\n`
}
