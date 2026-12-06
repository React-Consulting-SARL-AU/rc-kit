import { existsSync, readFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"

import { toPosixPath } from "./kit-package"

export interface PackageJson {
  name?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
  workspaces?:
    | string[]
    | { packages?: string[]; catalog?: Record<string, string> }
  catalog?: Record<string, string>
  overrides?: Record<string, string>
}

export interface Workspace {
  dir: string
  rel: string
  pkg: PackageJson
}

export function readPackageJson(dir: string): PackageJson | null {
  const path = join(dir, "package.json")

  if (!existsSync(path)) {
    return null
  }

  return JSON.parse(readFileSync(path, "utf8")) as PackageJson
}

export function workspacePatterns(pkg: PackageJson): string[] {
  if (Array.isArray(pkg.workspaces)) {
    return pkg.workspaces
  }

  return pkg.workspaces?.packages ?? []
}

export function catalogOf(pkg: PackageJson): Record<string, string> {
  return {
    ...pkg.catalog,
    ...(Array.isArray(pkg.workspaces) ? {} : pkg.workspaces?.catalog),
  }
}

export function dependenciesOf(pkg: PackageJson): Record<string, string> {
  return {
    ...pkg.optionalDependencies,
    ...pkg.peerDependencies,
    ...pkg.devDependencies,
    ...pkg.dependencies,
  }
}

export function listWorkspaces(root: string): Workspace[] {
  const rootPkg = readPackageJson(root)

  if (!rootPkg) {
    return []
  }

  const dirs = new Set<string>()

  for (const pattern of workspacePatterns(rootPkg)) {
    const glob = new Bun.Glob(`${pattern.replace(/\/$/, "")}/package.json`)

    for (const file of glob.scanSync({ cwd: root, onlyFiles: true })) {
      if (!file.includes("node_modules")) {
        dirs.add(dirname(join(root, file)))
      }
    }
  }

  return [
    { dir: root, rel: ".", pkg: rootPkg },
    ...[...dirs].toSorted().flatMap((dir) => {
      const pkg = readPackageJson(dir)

      return pkg ? [{ dir, rel: toPosixPath(relative(root, dir)), pkg }] : []
    }),
  ]
}
