import { afterAll, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { migrateToKitPackage } from "./kit-migrate"
import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

function legacyProject(): string {
  return writeTree(tempDir(), {
    "package.json": {
      name: "contoso-mode",
      workspaces: { packages: ["apps/*", "packages/*"] },
      scripts: {
        preinstall: "bun scripts/ensure-rc-kit.ts",
        postinstall: "bun scripts/ensure-rc-kit.ts link",
        dev: "rc op:sync && turbo run dev",
      },
      devDependencies: { "@rc/kit": "link:../_rc-kit", turbo: "^2.0.0" },
    },
    "apps/admin/package.json": {
      name: "@contoso/admin",
      scripts: {
        "build:cloudflare":
          "bun ../../scripts/on-workers-ci.ts migrate:cloudflare && vp build && bun ../../scripts/upload-sourcemaps.ts --app admin --directory dist/client",
      },
    },
    "apps/admin/vite.config.ts": [
      'import { resolveBuildCommitSha } from "../../scripts/build-commit-sha"',
      'import { readDeployedPublicEnv } from "../../scripts/deployed-public-env"',
      "",
    ].join("\n"),
    "packages/shared/package.json": {
      name: "@contoso/shared",
      dependencies: { "@rc/kit": "link:../../../_rc-kit" },
    },
    "packages/shared/src/errors.ts":
      'import { serverErrorOptions } from "@rc/kit/observability/server"\nimport { Button } from "@rc/ui-labels"\n',
    "scripts/ensure-rc-kit.ts": "",
    "scripts/on-workers-ci.ts": "",
    "scripts/upload-sourcemaps.ts":
      'import { resolveBuildCommitSha } from "./build-commit-sha"\n',
    "scripts/build-commit-sha.ts": "",
    "scripts/deployed-public-env.ts": "",
    "scripts/seed.ts": 'import { x } from "./build-commit-sha"\n',
    "CLAUDE.md": "@../_rc-kit/rules/index.md\n\n# Contoso\n",
    "rc.config.json":
      '{\n  "$schema": "../_rc-kit/schema/rc.config.schema.json",\n  // commentaire gardé\n  "project": "contoso-mode",\n  "kit": ">=0.10.0"\n}\n',
    ".github/workflows/ci.yml": "      - run: bun install --cwd ../_rc-kit\n",
  })
}

describe("migrateToKitPackage", () => {
  test("a script only named in ignore lists is removed, with its entries", () => {
    const root = writeTree(tempDir(), {
      "package.json": {
        name: "contoso-site",
        devDependencies: { "@rc/kit": "link:../_rc-kit" },
      },
      "biome.jsonc":
        '{\n  "files": {\n    "includes": [\n      "**",\n      "!scripts/ensure-rc-kit.ts",\n      "!scripts/on-workers-ci.ts"\n    ]\n  }\n}\n',
      "tsconfig.json":
        '{\n  "exclude": [\n    "dist",\n    "scripts/upload-sourcemaps.ts"\n  ]\n}\n',
      "rc.config.json": '{ "project": "contoso-site", "kit": ">=0.10.0" }\n',
      "scripts/ensure-rc-kit.ts": "",
      "scripts/on-workers-ci.ts": "",
      "scripts/upload-sourcemaps.ts":
        'import { resolveBuildCommitSha } from "./build-commit-sha"\n',
      "scripts/build-commit-sha.ts": "",
    })

    migrateToKitPackage({ root, kitVersion: "0.13.0" })

    for (const script of [
      "on-workers-ci",
      "upload-sourcemaps",
      "build-commit-sha",
    ]) {
      expect(existsSync(join(root, `scripts/${script}.ts`))).toBe(false)
    }

    expect(readFileSync(join(root, "biome.jsonc"), "utf8")).toBe(
      '{\n  "files": {\n    "includes": [\n      "**"\n    ]\n  }\n}\n'
    )
    expect(readFileSync(join(root, "tsconfig.json"), "utf8")).toBe(
      '{\n  "exclude": [\n    "dist"\n  ]\n}\n'
    )
  })

  test("an app outside the workspaces is migrated without its own kit dependency", () => {
    const root = writeTree(tempDir(), {
      "package.json": {
        name: "contoso-books",
        devDependencies: { "@rc/kit": "link:../_rc-kit" },
      },
      "workers/jobs/package.json": {
        name: "contoso-jobs",
        scripts: {
          "build:cloudflare":
            "wrangler deploy --dry-run --define __RC_BUILD_SHA__:$(bun ../../scripts/build-commit-sha.ts) && bun ../../scripts/upload-sourcemaps.ts --app jobs --directory dist",
        },
      },
      "rc.config.json":
        '{ "project": "contoso-books", "kit": ">=0.10.0", "apps": { "web": { "path": "." }, "jobs": { "path": "workers/jobs" } } }\n',
    })

    migrateToKitPackage({ root, kitVersion: "0.13.0" })

    const jobs = JSON.parse(
      readFileSync(join(root, "workers/jobs/package.json"), "utf8")
    )

    expect(jobs.scripts["build:cloudflare"]).toBe(
      "wrangler deploy --dry-run --define __RC_BUILD_SHA__:$(rc build:sha) && rc sentry:sourcemaps --app jobs --directory dist"
    )
    expect(jobs.devDependencies).toBeUndefined()
  })

  test("a Wrangler build reads its commit from rc build:sha", () => {
    const root = writeTree(tempDir(), {
      "package.json": {
        name: "contoso-api",
        scripts: {
          "build:cloudflare":
            "wrangler deploy --dry-run --define __RC_BUILD_SHA__:$(bun scripts/lib/build-commit-sha.ts)",
        },
        devDependencies: { "@rc/kit": "link:../_rc-kit" },
      },
      "rc.config.json": '{ "project": "contoso-api", "kit": ">=0.10.0" }\n',
      "vite.config.ts":
        'import { resolveBuildCommitSha } from "./scripts/lib/build-commit-sha.ts"\n',
    })

    migrateToKitPackage({ root, kitVersion: "0.13.0" })

    const manifest = JSON.parse(
      readFileSync(join(root, "package.json"), "utf8")
    )

    expect(manifest.scripts["build:cloudflare"]).toBe(
      "wrangler deploy --dry-run --define __RC_BUILD_SHA__:$(rc build:sha)"
    )
    expect(readFileSync(join(root, "vite.config.ts"), "utf8")).toBe(
      'import { resolveBuildCommitSha } from "@react-consulting/rc-kit/build"\n'
    )
  })

  test("moves a project from the sibling clone to the npm package", () => {
    const root = legacyProject()
    const result = migrateToKitPackage({ root, kitVersion: "0.13.0" })
    const read = (path: string) => readFileSync(join(root, path), "utf8")
    const json = (path: string) => JSON.parse(read(path))

    expect(json("package.json").devDependencies).toEqual({
      "@react-consulting/rc-kit": "^0.13.0",
      turbo: "^2.0.0",
    })
    expect(json("package.json").scripts).toEqual({
      dev: "rc secrets:pull && turbo run dev",
    })
    expect(json("packages/shared/package.json").dependencies).toEqual({
      "@react-consulting/rc-kit": "^0.13.0",
    })
    expect(json("apps/admin/package.json")).toMatchObject({
      scripts: {
        "build:cloudflare":
          "rc ci:only migrate:cloudflare && vp build && rc sentry:sourcemaps --app admin --directory dist/client",
      },
      devDependencies: { "@react-consulting/rc-kit": "^0.13.0" },
    })
    expect(read("apps/admin/vite.config.ts")).toBe(
      [
        'import { resolveBuildCommitSha } from "@react-consulting/rc-kit/build"',
        'import { readDeployedPublicEnv } from "@react-consulting/rc-kit/build"',
        "",
      ].join("\n")
    )
    expect(read("packages/shared/src/errors.ts")).toBe(
      'import { serverErrorOptions } from "@react-consulting/rc-kit/observability/server"\nimport { Button } from "@rc/ui-labels"\n'
    )
    expect(read("CLAUDE.md")).toBe(
      "@node_modules/@react-consulting/rc-kit/rules/index.md\n\n# Contoso\n"
    )
    expect(read("rc.config.json")).toBe(
      '{\n  "$schema": "./node_modules/@react-consulting/rc-kit/schema/rc.config.schema.json",\n  // commentaire gardé\n  "project": "contoso-mode",\n  "kit": ">=0.13.0"\n}\n'
    )
    expect(
      [
        "ensure-rc-kit",
        "on-workers-ci",
        "upload-sourcemaps",
        "deployed-public-env",
      ].map((name) => existsSync(join(root, `scripts/${name}.ts`)))
    ).toEqual([false, false, false, false])
    expect(existsSync(join(root, "scripts/build-commit-sha.ts"))).toBe(true)
    expect(result.manual).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "scripts/build-commit-sha.ts est encore utilisé"
        ),
        expect.stringContaining(".github/workflows/ci.yml"),
      ])
    )
  })

  test("adds the kit key and writes nothing with dryRun", () => {
    const root = legacyProject()

    writeTree(root, { "rc.config.json": '{\n  "project": "contoso-mode"\n}\n' })

    const before = readFileSync(join(root, "package.json"), "utf8")
    const result = migrateToKitPackage({
      root,
      kitVersion: "0.13.0",
      dryRun: true,
    })

    expect(readFileSync(join(root, "package.json"), "utf8")).toBe(before)
    expect(existsSync(join(root, "scripts/ensure-rc-kit.ts"))).toBe(true)
    expect(result.changes.map((change) => change.file)).toContain(
      "rc.config.json"
    )

    migrateToKitPackage({ root, kitVersion: "0.13.0" })

    expect(
      JSON.parse(readFileSync(join(root, "rc.config.json"), "utf8"))
    ).toEqual({
      $schema:
        "./node_modules/@react-consulting/rc-kit/schema/rc.config.schema.json",
      kit: ">=0.13.0",
      project: "contoso-mode",
    })
  })

  test("is idempotent", () => {
    const root = legacyProject()

    migrateToKitPackage({ root, kitVersion: "0.13.0" })

    expect(migrateToKitPackage({ root, kitVersion: "0.13.0" }).changes).toEqual(
      []
    )
  })

  test("maps legacy --project uploads to apps and renames op:sync", () => {
    const root = writeTree(tempDir(), {
      "package.json": {
        name: "contoso-stay",
        workspaces: ["apps/*"],
        scripts: {
          "op:sync": "rc op:sync",
          dev: "bun run op:sync && turbo run dev",
        },
        devDependencies: { "@rc/kit": "link:../_rc-kit" },
      },
      "apps/api/package.json": {
        name: "@contoso/api",
        scripts: {
          "build:cloudflare":
            "wrangler deploy --dry-run --outdir dist && bun ../../scripts/upload-sourcemaps.ts --project ctz-api --directory dist",
        },
      },
      "apps/tools/package.json": {
        name: "@contoso/tools",
        scripts: {
          build:
            "bun ../../scripts/upload-sourcemaps.ts --project ctz-tools --directory dist",
        },
      },
      "scripts/upload-sourcemaps.ts":
        'const SENTRY_ORG = process.env.SENTRY_ORG ?? "contoso-org"\n',
      ".worktrees/kit/src/a.ts": 'import "@rc/kit"\n',
      ".github/actions/setup/action.yml": "        path: .rc-kit\n",
      ".env.example": "# secrets lus par rc op:sync\n",
      "scripts/dev/boot.ts":
        'spawnSync(rc, ["op:sync"])\nconsole.warn("rc op:sync a échoué")\nthrow new Error("lance `bun run op:sync`")\n',
      "vendor/other/.git": "gitdir: elsewhere\n",
      "vendor/other/b.ts": 'import "@rc/kit"\n',
      "CLAUDE.md": "bun dev   # rc op:sync puis turbo\n",
      "apps/api/wrangler.jsonc": "// secrets lus par `rc op:sync`\n{}\n",
      "rc.config.json":
        '{\n  "project": "contoso-stay",\n  "apps": { "api": { "path": "apps/api" } }\n}\n',
    })
    const result = migrateToKitPackage({ root, kitVersion: "0.13.0" })
    const json = (path: string) =>
      JSON.parse(readFileSync(join(root, path), "utf8"))

    expect(json("package.json").scripts).toEqual({
      "secrets:pull": "rc secrets:pull",
      dev: "bun run secrets:pull && turbo run dev",
    })
    expect(json("apps/api/package.json").scripts["build:cloudflare"]).toEndWith(
      "rc sentry:sourcemaps --app api --directory dist"
    )
    expect(json("apps/tools/package.json").scripts.build).toContain(
      "--project ctz-tools"
    )
    expect(
      result.changes.find((change) => change.file === "package.json")?.detail
    ).not.toContain("script op:sync,")
    expect(json("rc.config.json").sentry).toEqual({
      org: "contoso-org",
      projects: { api: "ctz-api" },
    })
    expect(result.manual.some((line) => line.includes("ctz-tools"))).toBe(true)
    expect(
      result.manual.some((line) =>
        line.startsWith(".github/actions/setup/action.yml")
      )
    ).toBe(true)
    expect(result.manual.some((line) => line.includes(".env.example"))).toBe(
      true
    )
    expect(readFileSync(join(root, "CLAUDE.md"), "utf8")).toContain(
      "rc secrets:pull puis turbo"
    )
    expect(
      readFileSync(join(root, "apps/api/wrangler.jsonc"), "utf8")
    ).toContain("`rc secrets:pull`")
    expect(readFileSync(join(root, "scripts/dev/boot.ts"), "utf8")).toBe(
      'spawnSync(rc, ["secrets:pull"])\nconsole.warn("rc secrets:pull a échoué")\nthrow new Error("lance `bun run secrets:pull`")\n'
    )
    expect(result.changes.map((change) => change.file)).not.toContain(
      ".worktrees/kit/src/a.ts"
    )
    expect(result.changes.map((change) => change.file)).not.toContain(
      "vendor/other/b.ts"
    )
  })
})
