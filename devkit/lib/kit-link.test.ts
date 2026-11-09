import { describe, expect, test } from "bun:test"
import { homedir } from "node:os"
import { join, resolve } from "node:path"

import {
  hasLfAttributes,
  isPortableImport,
  resolveImport,
  rulesImportsOf,
  toPosixPath,
} from "./kit-link"

describe("kit-link", () => {
  test("lists the rules imports of an instructions file", () => {
    expect(
      rulesImportsOf(
        "@../_rc-kit/rules/index.md\n\n# Projet\n@~/Projets/_rc-kit/rules/index.md\nvoir @rules/index.md dans le texte\n"
      )
    ).toEqual(["../_rc-kit/rules/index.md", "~/Projets/_rc-kit/rules/index.md"])
  })

  test("accepts only relative imports", () => {
    expect(isPortableImport("../_rc-kit/rules/index.md")).toBe(true)
    expect(isPortableImport("~/Projets/_rc-kit/rules/index.md")).toBe(false)
    expect(isPortableImport("/srv/_rc-kit/rules/index.md")).toBe(false)
    expect(isPortableImport("C:/code/_rc-kit/rules/index.md")).toBe(false)
  })

  test("resolves an import from the project or the home directory", () => {
    expect(resolveImport("../_rc-kit/rules/index.md", "/p/app")).toBe(
      resolve("/p/app", "../_rc-kit/rules/index.md")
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
    expect(toPosixPath("..\\_rc-kit")).toBe("../_rc-kit")
  })
})
