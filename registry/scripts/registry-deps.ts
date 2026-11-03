import { dirname, join } from "node:path"

interface RegistryFile {
  path: string
  target?: string
  type: string
}

interface RegistryItem {
  dependencies?: string[]
  files: RegistryFile[]
  name: string
  registryDependencies?: string[]
  [key: string]: unknown
}

interface Registry {
  items: RegistryItem[]
  [key: string]: unknown
}

const NAMESPACE = "@rc"
const PEER_PACKAGES = new Set(["react", "react-dom"])
const IMPORT_RE =
  /(?:import|export)\s[^"']*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g
const ALIASES: [string, string][] = [
  ["@/components/ui/", "src/ui/"],
  ["@/components/dev-toolbar/", "src/blocks/dev-toolbar/"],
  ["@/lib/", "src/lib/"],
  ["@/hooks/", "src/hooks/"],
]
const SOURCE_EXTENSIONS = [".tsx", ".ts"]
// Peer dependencies a package needs at runtime without being imported by our files.
const EXTRA_DEPENDENCIES: Record<string, string[]> = {
  "rich-text-editor": ["@tiptap/pm"],
}

const root = join(import.meta.dir, "..")
const registryPath = join(root, "registry.json")
const registry = (await Bun.file(registryPath).json()) as Registry
const manifest = (await Bun.file(join(root, "package.json")).json()) as {
  dependencies: Record<string, string>
}

const owners = new Map<string, string>()

for (const item of registry.items) {
  for (const file of item.files) {
    owners.set(file.path, item.name)
  }
}

function packageName(specifier: string): string {
  const parts = specifier.split("/")

  return specifier.startsWith("@")
    ? parts.slice(0, 2).join("/")
    : (parts[0] ?? specifier)
}

async function resolveSource(base: string): Promise<string | undefined> {
  for (const extension of ["", ...SOURCE_EXTENSIONS]) {
    if (await Bun.file(join(root, `${base}${extension}`)).exists()) {
      return `${base}${extension}`
    }
  }

  return undefined
}

async function resolveAlias(
  specifier: string,
  from: string
): Promise<string | undefined> {
  if (specifier.startsWith(".")) {
    return resolveSource(join(dirname(from), specifier))
  }

  const alias = ALIASES.find(([prefix]) => specifier.startsWith(prefix))

  return alias
    ? resolveSource(specifier.replace(alias[0], alias[1]))
    : undefined
}

const problems: string[] = []

for (const item of registry.items) {
  const registryDependencies = new Set<string>()
  const dependencies = new Set<string>(
    (EXTRA_DEPENDENCIES[item.name] ?? []).map(
      (name) => `${name}@${manifest.dependencies[name]}`
    )
  )

  for (const file of item.files) {
    if (!SOURCE_EXTENSIONS.some((extension) => file.path.endsWith(extension))) {
      continue
    }

    const source = await Bun.file(join(root, file.path)).text()

    for (const match of source.matchAll(IMPORT_RE)) {
      const specifier = match[1] ?? match[2] ?? ""

      if (specifier.startsWith("@/") || specifier.startsWith(".")) {
        const resolved = await resolveAlias(specifier, file.path)
        const owner = resolved ? owners.get(resolved) : undefined

        if (!owner) {
          problems.push(
            `${item.name}: ${specifier} (in ${file.path}) belongs to no item`
          )
        } else if (owner !== item.name) {
          registryDependencies.add(`${NAMESPACE}/${owner}`)
        }

        continue
      }

      const name = packageName(specifier)

      if (
        PEER_PACKAGES.has(name) ||
        specifier.startsWith("node:") ||
        specifier.startsWith("bun:")
      ) {
        continue
      }

      const range = manifest.dependencies[name]

      if (!range) {
        problems.push(
          `${item.name}: ${name} is not in package.json dependencies`
        )
        continue
      }

      dependencies.add(`${name}@${range}`)
    }
  }

  item.registryDependencies = [...registryDependencies].toSorted()
  item.dependencies = [...dependencies].toSorted()

  if (item.registryDependencies.length === 0) {
    delete item.registryDependencies
  }

  if (item.dependencies.length === 0) {
    delete item.dependencies
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"))
  process.exit(1)
}

const next = `${JSON.stringify(registry, null, 2)}\n`
const current = JSON.stringify(await Bun.file(registryPath).json(), null, 2)

if (process.argv.includes("--check")) {
  if (`${current}\n` !== next) {
    console.error(
      "registry.json dependencies are stale: run `bun run registry:deps`"
    )
    process.exit(1)
  }
} else {
  await Bun.write(registryPath, next)
  Bun.spawnSync(["bunx", "vp", "fmt", "registry.json"], { cwd: root })
  console.log(
    `registry.json: ${registry.items.length} items, dependencies synced from imports`
  )
}
