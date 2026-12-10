import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  type Mock,
  spyOn,
  test,
} from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { main } from "./cli"
import { cleanupTempDirs, tempDir, writeTree } from "./lib/test-utils"

afterAll(cleanupTempDirs)

let output: string[] = []
let spies: Mock<(...args: unknown[]) => void>[] = []
let stdout: Mock<typeof process.stdout.write>

beforeEach(() => {
  output = []
  spies = (["log", "error", "warn"] as const).map((method) =>
    spyOn(console, method).mockImplementation((...args: unknown[]) => {
      output.push(args.join(" "))
    })
  )
  stdout = spyOn(process.stdout, "write").mockImplementation((chunk) => {
    output.push(String(chunk))
    return true
  })
})

afterEach(() => {
  for (const spy of spies) {
    spy.mockRestore()
  }

  stdout.mockRestore()
})

function project(adminName = "gfa-admin-local"): string {
  return writeTree(tempDir(), {
    "rc.config.json": {
      project: "contoso-mode",
      prefix: "gfa",
      account: "contoso",
      apps: { admin: { path: "apps/admin" } },
      infisical: { projectId: "11111111-1111-4111-8111-111111111111" },
    },
    "apps/admin/wrangler.jsonc": {
      name: adminName,
      account_id: "0123456789abcdef0123456789abcdef",
      vars: { ENVIRONMENT: "local" },
      env: {
        production: {
          name: "gfa-admin-prod",
          vars: { ENVIRONMENT: "production" },
        },
      },
    },
  })
}

describe("rc", () => {
  test("prints the help", async () => {
    expect(await main(["--help"])).toBe(0)
    expect(output.join("\n")).toContain("check:naming")
    expect(await main(["deploy", "--help"])).toBe(0)
    expect(output.join("\n")).toContain("Usage : rc deploy <app|all>")
  })

  test("refuses an unknown command", async () => {
    expect(await main(["publish"])).toBe(1)
  })

  test("explains a missing or invalid rc.config.json", async () => {
    const empty = tempDir()

    expect(await main(["check:naming", "--root", empty])).toBe(1)
    expect(output.join("\n")).toContain("Aucun rc.config.json")

    writeTree(empty, { "rc.config.json": { project: "x" } })
    expect(await main(["check:naming", "--root", empty])).toBe(1)
    expect(output.join("\n")).toContain("propriété requise « prefix » absente")
  })

  test("check:naming exits non-zero on a violation", async () => {
    expect(await main(["check:naming", "--root", project()])).toBe(0)
    expect(
      await main(["check:naming", "--root", project("contoso-mode-admin")])
    ).toBe(1)
    expect(output.join("\n")).toContain("attendu gfa-admin-local")
  })

  test("reads --config from another place than the project", async () => {
    const root = project()
    const elsewhere = writeTree(tempDir(), {
      "rc.json": {
        project: "contoso-mode",
        prefix: "gio",
        account: "contoso",
        apps: { admin: { path: "apps/admin" } },
        infisical: { projectId: "11111111-1111-4111-8111-111111111111" },
      },
    })

    expect(
      await main([
        "check:naming",
        "--root",
        root,
        "--config",
        join(elsewhere, "rc.json"),
      ])
    ).toBe(1)
  })

  test("check:deploy-config and audit", async () => {
    const root = project()

    expect(await main(["check:deploy-config", "--root", root])).toBe(0)
    expect(await main(["audit", "--root", root, "--format", "text"])).toBe(1)
    expect(await main(["audit", "--root", root, "--format", "pdf"])).toBe(1)

    const report = join(tempDir(), "audit.md")

    expect(await main(["audit", "--root", root, "--output", report])).toBe(1)
    expect(readFileSync(report, "utf8")).toContain(
      "# Audit de conformité @react-consulting/rc-kit : contoso-mode"
    )
  })

  test("new scaffolds from a template and refuses a bad account id", async () => {
    const template = writeTree(tempDir(), {
      "package.json": {
        name: "rc-template",
        devDependencies: { "@react-consulting/rc-kit": "link:.." },
      },
      "apps/admin/wrangler.jsonc": '{ "name": "tpl-admin-local" }',
    })
    const target = join(tempDir(), "demo")

    expect(
      await main([
        "new",
        target,
        "--name",
        "demo",
        "--prefix",
        "dmo",
        "--account",
        "demo",
        "--account-id",
        "nope",
        "--template",
        template,
        "--no-install",
      ])
    ).toBe(1)
    expect(output.join("\n")).toContain("--account-id « nope »")
    expect(
      await main([
        "new",
        target,
        "--name",
        "demo",
        "--prefix",
        "dmo",
        "--account",
        "demo",
        "--account-id",
        "0123456789abcdef0123456789abcdef",
        "--template",
        template,
        "--no-install",
      ])
    ).toBe(0)
    expect(output.join("\n")).toContain("  bun install\n  bun run format")
    expect(
      readFileSync(join(target, "apps/admin/wrangler.jsonc"), "utf8")
    ).toContain("dmo-admin-local")
    expect(
      JSON.parse(readFileSync(join(target, "package.json"), "utf8"))
        .devDependencies["@react-consulting/rc-kit"]
    ).toMatch(/^\^\d+\.\d+\.\d+/)
  })

  test("runs a script only inside Workers Builds", async () => {
    const previous = process.env.WORKERS_CI

    delete process.env.WORKERS_CI

    expect(await main(["ci:only", "migrate:cloudflare"])).toBe(0)
    expect(output.join("\n")).toContain("n'est pas lancé")

    if (previous !== undefined) {
      process.env.WORKERS_CI = previous
    }
  })

  test("check:commit-message needs no project and judges the header", async () => {
    const dir = writeTree(tempDir(), {
      "good.txt": "fix(api): refuse an expired invite\n",
      "bad.txt": "Fix: Refuse An Expired Invite.\n",
    })

    expect(await main(["check:commit-message", join(dir, "good.txt")])).toBe(0)
    expect(await main(["check:commit-message", join(dir, "bad.txt")])).toBe(1)
    expect(output.join("\n")).toContain("le type doit être en minuscules")
    expect(await main(["check:commit-message"])).toBe(1)
  })

  test("check:worker-bundle refuses an unbound React and an empty folder", async () => {
    const dir = writeTree(tempDir(), {
      "bad/index.js": "export const v = () => React.createElement('a')",
      "good/index.js": "export default {}",
    })

    expect(
      await main(["check:worker-bundle", "--directory", join(dir, "good")])
    ).toBe(0)
    expect(
      await main(["check:worker-bundle", "--directory", join(dir, "bad")])
    ).toBe(1)
    expect(output.join("\n")).toContain("React is not defined")
    expect(await main(["check:worker-bundle", "--directory", tempDir()])).toBe(
      1
    )
  })

  test("i18n:merge and check:prisma-patch ask for their rc.config.json key", async () => {
    const root = project()

    expect(await main(["i18n:merge", "--root", root])).toBe(1)
    expect(output.join("\n")).toContain("La clé `i18n` manque")
    expect(await main(["check:prisma-patch", "--root", root])).toBe(1)
    expect(output.join("\n")).toContain("prisma.runtimePatch.markers")
  })

  test("finds rc.config.json from a subfolder of the project", async () => {
    const root = project()

    expect(
      await main(["check:deploy-config", "--root", join(root, "apps/admin")])
    ).toBe(0)
  })
})
