import { afterAll, describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  type AuditCheck,
  auditFailed,
  formatAuditMarkdown,
  formatAuditText,
  RULES_IMPORT,
  runAudit,
} from "./audit"
import { ACCOUNTS } from "./naming"
import { TEMPLATE_DIR } from "./paths"
import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

const RC = ACCOUNTS["react-consulting"]

const RC_CONFIG = {
  project: "contoso-mode",
  kit: ">=0.1.0",
  prefix: "gfa",
  account: "react-consulting",
  apps: { admin: { path: "apps/admin" } },
  infisical: { projectId: "11111111-1111-4111-8111-111111111111" },
}

const ADMIN_WRANGLER = {
  name: "gfa-admin-local",
  account_id: RC,
  d1_databases: [
    {
      binding: "DB",
      database_name: "gfa-d1-local",
      database_id: "gfa-d1-local",
    },
  ],
  vars: { ENVIRONMENT: "local" },
  env: {
    production: {
      name: "gfa-admin-prod",
      d1_databases: [
        {
          binding: "DB",
          database_name: "gfa-d1-prod",
          database_id: "4f0c2a7e-1111-2222-3333-444455556666",
        },
      ],
      vars: { ENVIRONMENT: "production" },
    },
  },
}

function conformingProject(): string {
  return writeTree(tempDir(), {
    "rc.config.json": RC_CONFIG,
    "CLAUDE.md": `${RULES_IMPORT}\n\n# Contoso Mode\n`,
    ".gitattributes": "* text=auto eol=lf\n",
    ".gitignore": "node_modules/\n.env*\n.infisical-token\n",
    "scripts/ensure-rc-kit.ts": readFileSync(
      join(TEMPLATE_DIR, "scripts/ensure-rc-kit.ts"),
      "utf8"
    ),
    "package.json": {
      name: "contoso-mode",
      scripts: {
        preinstall: "bun scripts/ensure-rc-kit.ts",
        postinstall: "bun scripts/ensure-rc-kit.ts link",
      },
      workspaces: {
        packages: ["apps/*", "packages/*"],
        catalog: { "vite-plus": "1.4.0" },
      },
      devDependencies: {
        "@rc/kit": "link:../_rc-kit",
        "vite-plus": "catalog:",
      },
    },
    "vite.config.ts": 'import { rcFmt, rcLint } from "@rc/kit/vite-plus"\n',
    "scripts/on-workers-ci.ts": readFileSync(
      join(TEMPLATE_DIR, "scripts/on-workers-ci.ts"),
      "utf8"
    ),
    "apps/admin/package.json": {
      name: "@gfa/admin",
      scripts: {
        "build:cloudflare": "vp build",
        "deploy:cloudflare": "wrangler deploy",
        "upload:cloudflare": "wrangler versions upload",
      },
      dependencies: { "@base-ui/react": "^1.0.0" },
    },
    "apps/admin/src/components/ui/button.tsx": "export {}\n",
    "apps/admin/components.json": {
      registries: { "@rc": "https://rc.example/r/{name}.json" },
    },
    "apps/admin/wrangler.jsonc": ADMIN_WRANGLER,
    "packages/db/package.json": {
      name: "@gfa/db",
      dependencies: { "@prisma/client": "^7.0.0" },
      devDependencies: { prisma: "^7.0.0" },
    },
  })
}

function byTitle(checks: AuditCheck[]): Record<string, AuditCheck> {
  return Object.fromEntries(checks.map((entry) => [entry.title, entry]))
}

describe("runAudit", () => {
  test("asks every app for the standard Workers Builds scripts", () => {
    const root = conformingProject()

    writeTree(root, {
      "apps/admin/package.json": { name: "@gfa/admin", scripts: {} },
    })

    const entry = runAudit({ root }).find((item) =>
      item.title.startsWith("scripts Workers Builds")
    )

    expect(entry?.status).toBe("warn")
    expect(entry?.details).toEqual([
      "apps/admin/package.json : build:cloudflare, deploy:cloudflare, upload:cloudflare manquant(s)",
    ])
  })

  test("asks to ignore the Infisical token file", () => {
    const root = conformingProject()

    writeTree(root, { ".gitignore": "node_modules/\n" })

    const entry = runAudit({ root }).find(
      (item) => item.title === ".infisical-token ignoré par .gitignore"
    )

    expect(entry?.status).toBe("fail")
  })

  test("passes a project that follows every rule", () => {
    const checks = runAudit({ root: conformingProject() })

    expect(
      checks.filter(
        (entry) => entry.status === "fail" || entry.status === "warn"
      )
    ).toEqual([])
    expect(auditFailed(checks)).toBe(false)
  })

  test("accepts the rules import through AGENTS.md", () => {
    const root = conformingProject()

    writeTree(root, {
      "CLAUDE.md": "@AGENTS.md\n",
      "AGENTS.md": `${RULES_IMPORT}\n`,
    })

    expect(
      byTitle(runAudit({ root }))["CLAUDE.md importe les règles communes"]
        ?.status
    ).toBe("pass")
  })

  test("flags every deviation with a fix hint", () => {
    const root = writeTree(tempDir(), {
      "op.config.json": { vault: "DEV - React Consulting" },
      "CLAUDE.md": "# Legacy\n",
      "biome.jsonc": "{}",
      ".env.dev.tpl": "",
      "package.json": {
        name: "legacy",
        workspaces: ["apps/*", "packages/*"],
        devDependencies: { "@biomejs/biome": "^2.0.0", ultracite: "^7.0.0" },
      },
      "scripts/op-sync.ts": "",
      "scripts/deploy-admin.ts": "",
      "scripts/check-deploy-config.ts": "",
      "scripts/morocco-borders.ts": "",
      "apps/admin/package.json": {
        name: "@legacy/admin",
        dependencies: {
          "@radix-ui/react-dialog": "1",
          "@floating-ui/react": "1",
        },
      },
      "apps/admin/src/components/ui/button.tsx": "",
      "packages/db/package.json": {
        name: "@legacy/db",
        dependencies: { "drizzle-orm": "1" },
        devDependencies: { "drizzle-kit": "1" },
      },
    })
    const checks = byTitle(runAudit({ root }))
    const failed = Object.values(checks)
      .filter((entry) => entry.status === "fail")
      .map((entry) => entry.title)

    expect(failed).toEqual([
      "rc.config.json présent et valide",
      "dépendance @rc/kit à la racine",
      "op.config.json supprimé",
      "CLAUDE.md importe les règles communes",
      ".gitattributes impose les fins de ligne LF",
      "pas de Biome ni d'Ultracite",
      "Vite+ avec le preset @rc/kit/vite-plus",
      "pas de Drizzle",
      "Prisma dans packages/db",
      "@base-ui/react dans les workspaces avec components/ui",
      "pas de Radix ni de Floating UI",
      "components.json déclare le registre @rc",
      ".infisical-token ignoré par .gitignore",
      "pas de script local qui doublonne rc",
    ])
    expect(checks["pas de script local qui doublonne rc"]?.details).toEqual([
      "scripts/check-deploy-config.ts → rc check:deploy-config",
      "scripts/deploy-admin.ts → rc deploy <app|all> [env]",
      "scripts/op-sync.ts → rc op:sync",
    ])
    expect(checks["pas de Drizzle"]?.details).toEqual([
      "packages/db/package.json : drizzle-kit, drizzle-orm",
    ])
    expect(checks["pas de gabarit d'ancien coffre (.env.*.tpl)"]).toMatchObject(
      { status: "warn", details: [".env.dev.tpl"] }
    )
    expect(checks["nommage Cloudflare (rc check:naming)"]?.status).toBe("skip")
    expect(
      Object.values(checks).every(
        (entry) => entry.status !== "fail" || Boolean(entry.fix)
      )
    ).toBe(true)
  })

  test("flags a leftover onePassword key and a placeholder Infisical project", () => {
    const root = conformingProject()

    writeTree(root, {
      "rc.config.json": {
        ...RC_CONFIG,
        infisical: { projectId: "00000000-0000-0000-0000-000000000000" },
        onePassword: { vault: "DEV - React Consulting" },
      },
    })

    const checks = byTitle(runAudit({ root }))

    expect(checks["clé onePassword retirée de rc.config.json"]).toMatchObject({
      status: "fail",
      details: ["onePassword présent"],
    })
    expect(checks["rc.config.json présent et valide"]?.details).toEqual(
      expect.arrayContaining([
        expect.stringContaining("/onePassword : propriété inconnue"),
      ])
    )
    expect(checks["infisical.projectId renseigné"]).toMatchObject({
      status: "skip",
    })
  })

  test("flags a placeholder Infisical project on a valid config", () => {
    const root = conformingProject()

    writeTree(root, {
      "rc.config.json": {
        ...RC_CONFIG,
        infisical: { projectId: "00000000-0000-0000-0000-000000000000" },
      },
    })

    expect(
      byTitle(runAudit({ root }))["infisical.projectId renseigné"]
    ).toMatchObject({
      status: "fail",
      details: [expect.stringContaining("identifiant factice")],
    })
  })

  test("flags a machine-bound rc-kit setup", () => {
    const root = conformingProject()

    writeTree(root, {
      "CLAUDE.md": "@~/Projets/_rc-kit/rules/index.md\n",
      "rc.config.json": { ...RC_CONFIG, kit: ">=99.0.0" },
      "package.json": {
        name: "contoso-mode",
        workspaces: { catalog: { "vite-plus": "1.4.0" } },
        devDependencies: {
          "@rc/kit": "file:../_rc-kit",
          "vite-plus": "catalog:",
        },
      },
    })

    const checks = byTitle(runAudit({ root }))

    expect(checks["@rc/kit en link:../_rc-kit"]?.details).toEqual([
      "package.json racine : @rc/kit vaut « file:../_rc-kit »",
    ])
    expect(checks["clone rc-kit assez récent"]?.status).toBe("fail")
    expect(checks["import des règles par un chemin relatif"]?.details).toEqual([
      "@~/Projets/_rc-kit/rules/index.md dépend du poste",
    ])
  })

  test("reports naming and deploy-config failures", () => {
    const root = conformingProject()
    const { production } = ADMIN_WRANGLER.env

    writeTree(root, {
      "apps/admin/wrangler.jsonc": {
        ...ADMIN_WRANGLER,
        name: "contoso-mode-admin",
        env: {
          production: {
            ...production,
            vars: {},
            d1_databases: [
              {
                ...production.d1_databases[0],
                database_id: "00000000-0000-0000-0000-000000000000",
              },
            ],
          },
        },
      },
    })

    const checks = byTitle(runAudit({ root }))

    expect(checks["nommage Cloudflare (rc check:naming)"]?.details).toEqual([
      "apps/admin/wrangler.jsonc [niveau haut] Worker « contoso-mode-admin » : attendu gfa-admin-local (<pfx>-<rôle>-<env>) → gfa-admin-local",
    ])
    expect(
      checks["environnements Wrangler complets (rc check:deploy-config)"]
        ?.details
    ).toEqual([
      "apps/admin/wrangler.jsonc [env.production] : ENVIRONMENT déclaré(s) au niveau local mais absent(s) des vars et de secrets.required (un environnement n'hérite pas des vars).",
    ])
    expect(
      checks["cohérence local / déploiements (avertissements)"]?.details?.[0]
    ).toContain("identifiants factices")
  })
})

describe("audit formats", () => {
  const checks: AuditCheck[] = [
    { theme: "Cloudflare", title: "nommage", status: "pass" },
    {
      theme: "Cloudflare",
      title: "environnements",
      status: "fail",
      details: ["env.production : X absent"],
      fix: "Déclare X.",
    },
    {
      theme: "Stack",
      title: "Prisma",
      status: "skip",
      details: ["pas de packages/db"],
    },
  ]

  test("renders a markdown checklist grouped by theme", () => {
    expect(formatAuditMarkdown(checks, { project: "demo", root: "/p" })).toBe(
      [
        "# Audit de conformité rc-kit : demo",
        "",
        "Projet : `/p`",
        "",
        "**Résultat : 1 en échec, 0 avertissement(s), 1 conforme(s), 1 sans objet.**",
        "",
        "## Cloudflare",
        "",
        "- [x] nommage",
        "- [ ] environnements",
        "  - env.production : X absent",
        "  - **Correctif :** Déclare X.",
        "",
        "## Stack",
        "",
        "- [x] (sans objet) Prisma",
        "  - pas de packages/db",
        "",
      ].join("\n")
    )
  })

  test("renders plain text", () => {
    expect(formatAuditText(checks, { project: "demo" })).toContain(
      "FAIL environnements"
    )
  })
})
