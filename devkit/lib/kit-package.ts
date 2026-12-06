import { lstatSync, readlinkSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, resolve } from "node:path"

export const KIT_PACKAGE = "@react-consulting/rc-kit"
export const LEGACY_KIT_PACKAGE = "@rc/kit"
export const KIT_RULES_PATH = `node_modules/${KIT_PACKAGE}/rules/index.md`
export const RULES_IMPORT = `@${KIT_RULES_PATH}`
export const KIT_SCHEMA_PATH = `./node_modules/${KIT_PACKAGE}/schema/rc.config.schema.json`
export const GITATTRIBUTES = "* text=auto eol=lf\n"

const RULES_IMPORT_RE = /^@(\S*rules\/index\.md)\s*$/gm
const LF_ATTRIBUTES_RE = /^\*\s.*\beol=lf\b/m
const LOCAL_SPEC_RE = /^(?:link|file|portal|workspace):/

export function rulesImportsOf(text: string): string[] {
  return [...text.matchAll(RULES_IMPORT_RE)].map((match) => match[1] ?? "")
}

export function isPortableImport(spec: string): boolean {
  return !(spec.startsWith("~") || isAbsolute(spec) || /^[A-Za-z]:/.test(spec))
}

export function resolveImport(spec: string, fromDir: string): string {
  return spec.startsWith("~/")
    ? join(homedir(), spec.slice(2))
    : resolve(fromDir, spec)
}

export function hasLfAttributes(text: string | null): boolean {
  return text !== null && LF_ATTRIBUTES_RE.test(text)
}

export function toPosixPath(path: string): string {
  return path.replaceAll("\\", "/")
}

export function isLocalSpec(spec: string): boolean {
  return LOCAL_SPEC_RE.test(spec)
}

export function installedKitDir(root: string): string {
  return join(root, "node_modules", ...KIT_PACKAGE.split("/"))
}

// bun link replaces node_modules/<pkg> with a symlink to the developer's clone.
export function linkedKitTarget(root: string): string | undefined {
  const dir = installedKitDir(root)

  try {
    return lstatSync(dir).isSymbolicLink()
      ? resolve(join(dir, ".."), readlinkSync(dir))
      : undefined
  } catch {
    return undefined
  }
}
