import { realpathSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, resolve } from "node:path"

export const KIT_DIR_NAME = "_rc-kit"
export const KIT_LINK_SPEC = `link:../${KIT_DIR_NAME}`
export const RULES_IMPORT = `@../${KIT_DIR_NAME}/rules/index.md`
export const GITATTRIBUTES = "* text=auto eol=lf\n"

const RULES_IMPORT_RE = /^@(\S*rules\/index\.md)\s*$/gm
const LF_ATTRIBUTES_RE = /^\*\s.*\beol=lf\b/m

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

export function sameDirectory(a: string, b: string): boolean {
  try {
    return realpathSync(a) === realpathSync(b)
  } catch {
    return false
  }
}
