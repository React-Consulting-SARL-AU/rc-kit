import { afterAll, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"

import {
  finishProject,
  isExcluded,
  replaceTokens,
  scaffold,
  type ScaffoldOptions,
  titleFromSlug,
} from "./scaffold"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

const TOKENS = {
  prefix: "gfa",
  slug: "contoso-mode",
  title: "Contoso Mode",
  account: "contoso",
  accountId: "0123456789abcdef0123456789abcdef",
}

const TEMPLATE_ACCOUNT_ID = "00000000000000000000000000000000"

function fixtureTemplate(): string {
  return writeTree(tempDir(), {
    "package.json": {
      name: "rc-template",
      devDependencies: {
        "@react-consulting/rc-kit": "link:..",
        "@tpl/shared": "workspace:*",
      },
    },
    "rc.config.json": {
      $schema: "../schema/rc.config.schema.json",
      project: "rc-template",
      prefix: "tpl",
      account: "example",
      apps: { admin: { path: "apps/admin" } },
      sentry: { org: "example", projects: { admin: "tpl-admin" } },
      infisical: { projectId: "00000000-0000-0000-0000-000000000000" },
    },
    "CLAUDE.md":
      "@node_modules/@react-consulting/rc-kit/rules/index.md\n\n# RC Template\n\nWorker tpl-admin-* (rc-template).\n",
    "apps/admin/package.json": {
      name: "@tpl/admin",
      dependencies: { "@tpl/shared": "workspace:*" },
    },
    "apps/admin/wrangler.jsonc": `{
  "name": "tpl-admin-local",
  "account_id": "${TEMPLATE_ACCOUNT_ID}",
  "d1_databases": [{ "binding": "DB", "database_name": "tpl-d1-local", "database_id": "tpl-d1-local" }],
  "env": { "production": { "name": "tpl-admin-prod" } },
}`,
    "apps/admin/.dev.vars.example": "BETTER_AUTH_SECRET=\n",
    "apps/admin/.dev.vars": "BETTER_AUTH_SECRET=real\n",
    "apps/admin/.env": "SECRET=1\n",
    "apps/admin/dist/server/index.js": "built",
    "apps/admin/node_modules/x/index.js": "dep",
    "apps/admin/.wrangler/state/db.sqlite": "state",
    "apps/admin/src/routeTree.gen.ts": "// generated\n",
    "packages/shared/src/turnstile.ts":
      'export const KEY = "0x4AAA-replace-with-tpl-turnstile"\n',
    "bun.lock": "{}",
    gitignore: "node_modules/\n.dev.vars*\n",
  })
}

function options(
  templateDir: string,
  targetDir: string,
  overrides: Partial<ScaffoldOptions> = {}
): ScaffoldOptions {
  return {
    ...TOKENS,
    templateDir,
    targetDir,
    kitVersion: "0.2.0",
    ...overrides,
  }
}

describe("replaceTokens", () => {
  test("replaces the prefix, scope, slug and title of the template", () => {
    expect(
      replaceTokens(
        '"@tpl/shared" tpl-web-prod "rc-template-prod" RC Template --tpl-x mytpl-a',
        TOKENS
      )
    ).toBe(
      '"@contoso-mode/shared" gfa-web-prod "contoso-mode-prod" Contoso Mode --gfa-x mytpl-a'
    )
  })

  test("replaces the account id token with the project's account", () => {
    expect(replaceTokens(TEMPLATE_ACCOUNT_ID, TOKENS)).toBe(TOKENS.accountId)
  })

  test("derives a title and skips build output and local secrets", () => {
    expect(titleFromSlug("contoso-mode")).toBe("Contoso Mode")
    expect(
      [
        "node_modules",
        ".wrangler",
        "dist",
        ".output",
        ".tanstack",
        ".turbo",
        "bun.lock",
        ".dev.vars",
        ".env",
        ".env.local",
      ].every(isExcluded)
    ).toBe(true)
    expect([".dev.vars.example", ".env.example", "src"].some(isExcluded)).toBe(
      false
    )
  })
})

describe("scaffold", () => {
  test("copies the template with its tokens replaced", () => {
    const template = fixtureTemplate()
    const target = join(tempDir(), "contoso-mode")
    const written = scaffold(options(template, target, { kitVersion: "0.2.0" }))
    const read = (path: string) => readFileSync(join(target, path), "utf8")

    expect(
      written
        .map((file) => relative(target, file).replaceAll("\\", "/"))
        .toSorted()
    ).toEqual([
      ".gitignore",
      "AGENTS.md",
      "CLAUDE.md",
      "apps/admin/.dev.vars.example",
      "apps/admin/package.json",
      "apps/admin/src/routeTree.gen.ts",
      "apps/admin/wrangler.jsonc",
      "package.json",
      "packages/shared/src/turnstile.ts",
      "rc.config.json",
    ])
    expect(read("AGENTS.md")).toBe(read("CLAUDE.md"))
    expect(read("apps/admin/wrangler.jsonc")).toContain(
      '"name": "gfa-admin-local"'
    )
    expect(read("apps/admin/wrangler.jsonc")).toContain(
      '"database_id": "gfa-d1-local"'
    )
    expect(read("apps/admin/wrangler.jsonc")).toContain(
      '"name": "gfa-admin-prod"'
    )
    expect(read("CLAUDE.md")).toBe(
      "@node_modules/@react-consulting/rc-kit/rules/index.md\n\n# Contoso Mode\n\nWorker gfa-admin-* (contoso-mode).\n"
    )
    expect(read("packages/shared/src/turnstile.ts")).toContain(
      "replace-with-gfa-turnstile"
    )
    expect(JSON.parse(read("apps/admin/package.json"))).toEqual({
      name: "@contoso-mode/admin",
      dependencies: { "@contoso-mode/shared": "workspace:*" },
    })
    expect(JSON.parse(read("package.json")).devDependencies).toEqual({
      "@react-consulting/rc-kit": "^0.2.0",
      "@contoso-mode/shared": "workspace:*",
    })
    expect(JSON.parse(read("rc.config.json"))).toMatchObject({
      $schema:
        "./node_modules/@react-consulting/rc-kit/schema/rc.config.schema.json",
      project: "contoso-mode",
      kit: ">=0.2.0",
      prefix: "gfa",
      account: "contoso",
      infisical: { projectId: "00000000-0000-0000-0000-000000000000" },
    })
    expect(existsSync(join(target, "apps/admin/.dev.vars"))).toBe(false)
  })

  test("uses an explicit kit spec and sets the account", () => {
    const target = join(tempDir(), "new")

    scaffold(
      options(fixtureTemplate(), target, {
        kitSpec: "0.1.0",
        account: "fabrikam",
        sentryOrg: "fabrikam-eu",
        accountId: "fedcba9876543210fedcba9876543210",
      })
    )

    expect(
      JSON.parse(readFileSync(join(target, "package.json"), "utf8"))
        .devDependencies["@react-consulting/rc-kit"]
    ).toBe("0.1.0")
    expect(
      readFileSync(join(target, "apps/admin/wrangler.jsonc"), "utf8")
    ).toContain("fedcba9876543210fedcba9876543210")
    expect(
      JSON.parse(readFileSync(join(target, "rc.config.json"), "utf8")).account
    ).toBe("fabrikam")
    expect(
      JSON.parse(readFileSync(join(target, "rc.config.json"), "utf8")).sentry
    ).toEqual({ org: "fabrikam-eu", projects: { admin: "gfa-admin" } })
  })

  test("links the kit to a local clone with --kit-path", () => {
    const parent = tempDir()
    const target = join(parent, "new")

    scaffold(
      options(fixtureTemplate(), target, { kitPath: join(parent, "kit") })
    )

    expect(
      JSON.parse(readFileSync(join(target, "package.json"), "utf8"))
        .devDependencies["@react-consulting/rc-kit"]
    ).toBe("link:../kit")
  })

  test("refuses a bad account id, prefix, slug or a non-empty directory", () => {
    const template = fixtureTemplate()

    expect(() =>
      scaffold(options(template, join(tempDir(), "x"), { account: "Bad Co" }))
    ).toThrow("--account")
    expect(() =>
      scaffold(
        options(template, join(tempDir(), "x"), { kitVersion: undefined })
      )
    ).toThrow("--kit-spec")
    const busy = writeTree(tempDir(), { "README.md": "" })

    expect(() =>
      scaffold(options(template, join(tempDir(), "x"), { accountId: "" }))
    ).toThrow("--account-id")
    expect(() =>
      scaffold(
        options(template, join(tempDir(), "x"), {
          accountId: TEMPLATE_ACCOUNT_ID,
        })
      )
    ).toThrow("--account-id")
    expect(() =>
      scaffold(options(template, join(tempDir(), "x"), { prefix: "tpl" }))
    ).toThrow("jeton du modèle")
    expect(() =>
      scaffold(options(template, join(tempDir(), "x"), { prefix: "gf" }))
    ).toThrow("trois lettres")
    expect(() =>
      scaffold(
        options(template, join(tempDir(), "x"), { slug: "Contoso Mode" })
      )
    ).toThrow("slug")
    expect(() => scaffold(options(template, busy))).toThrow("pas vide")
  })
})

describe("finishProject", () => {
  test("installs then formats the new project", () => {
    const { runner, calls } = fakeRunner(() => ({}))

    expect(
      finishProject({ targetDir: "/new", install: true, runner, log: () => {} })
    ).toBe(true)
    expect(
      calls.map((call) => [call.command.join(" "), call.options.cwd])
    ).toEqual([
      ["bun install", "/new"],
      ["bun run format", "/new"],
    ])
  })

  test("stops after a failed install", () => {
    const { runner, calls } = fakeRunner(() => ({ exitCode: 1 }))

    expect(
      finishProject({ targetDir: "/new", install: true, runner, log: () => {} })
    ).toBe(false)
    expect(calls).toHaveLength(1)
  })

  test("only prints the two commands with --no-install", () => {
    const { runner, calls } = fakeRunner(() => ({}))
    const lines: string[] = []

    expect(
      finishProject({
        targetDir: "/new",
        install: false,
        runner,
        log: (line) => lines.push(line),
      })
    ).toBe(true)
    expect(calls).toEqual([])
    expect(lines.join("\n")).toBe(
      "À lancer dans /new :\n  bun install\n  bun run format"
    )
  })
})
