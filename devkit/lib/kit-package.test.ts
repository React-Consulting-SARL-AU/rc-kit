import { describe, expect, test } from "bun:test"
import { mkdirSync, symlinkSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"

import {
  hasLfAttributes,
  installedKitDir,
  isLocalSpec,
  isPortableImport,
  linkedKitTarget,
  RULES_IMPORT,
  resolveImport,
  rulesImportsOf,
  toPosixPath,
} from "./kit-package"
import { tempDir } from "./test-utils"

describe("kit-package", () => {
  test("imports the rules from the installed package", () => {
    expect(RULES_IMPORT).toBe(
      "@node_modules/@react-consulting/rc-kit/rules/index.md"
    )
  })

  test("lists the rules imports of an instructions file", () => {
    expect(
      rulesImportsOf(
        "@node_modules/@react-consulting/rc-kit/rules/index.md\n\n# Projet\n@~/code/kit/rules/index.md\nvoir @rules/index.md dans le texte\n"
      )
    ).toEqual([
      "node_modules/@react-consulting/rc-kit/rules/index.md",
      "~/code/kit/rules/index.md",
    ])
  })

  test("accepts only relative imports", () => {
    expect(
      isPortableImport("node_modules/@react-consulting/rc-kit/rules/index.md")
    ).toBe(true)
    expect(isPortableImport("~/code/kit/rules/index.md")).toBe(false)
    expect(isPortableImport("/srv/kit/rules/index.md")).toBe(false)
    expect(isPortableImport("C:/code/kit/rules/index.md")).toBe(false)
  })

  test("resolves an import from the project or the home directory", () => {
    expect(resolveImport("node_modules/x/rules/index.md", "/p/app")).toBe(
      resolve("/p/app", "node_modules/x/rules/index.md")
    )
    expect(resolveImport("~/x/rules/index.md", "/p/app")).toBe(
      join(homedir(), "x/rules/index.md")
    )
  })

  test("detects LF line endings in .gitattributes", () => {
    expect(hasLfAttributes("* text=auto eol=lf\n")).toBe(true)
    expect(hasLfAttributes("*.png binary\n* text=auto eol=lf\n")).toBe(true)
    expect(hasLfAttributes("* text=auto\n")).toBe(false)
    expect(hasLfAttributes(null)).toBe(false)
  })

  test("writes Windows paths with forward slashes", () => {
    expect(toPosixPath("..\\kit")).toBe("../kit")
  })

  test("tells a published version from a local spec", () => {
    expect(isLocalSpec("^0.12.1")).toBe(false)
    expect(isLocalSpec("link:../kit")).toBe(true)
    expect(isLocalSpec("file:../kit")).toBe(true)
  })

  test("finds the clone behind a bun link", () => {
    const root = tempDir()
    const clone = tempDir()

    expect(linkedKitTarget(root)).toBeUndefined()

    mkdirSync(join(installedKitDir(root), ".."), { recursive: true })
    symlinkSync(clone, installedKitDir(root), "junction")

    expect(linkedKitTarget(root)).toBe(resolve(clone))
  })
})
