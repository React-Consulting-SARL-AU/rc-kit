import { join } from "node:path"

interface RegistryItem {
  dependencies?: string[]
  description: string
  name: string
  registryDependencies?: string[]
  type: string
}

const TYPE_LABELS: Record<string, string> = {
  "registry:block": "block",
  "registry:hook": "hook",
  "registry:lib": "lib",
  "registry:theme": "theme",
  "registry:ui": "ui",
}

const root = join(import.meta.dir, "..")
const { items } = (await Bun.file(join(root, "registry.json")).json()) as {
  items: RegistryItem[]
}

function cell(text: string): string {
  return text.replaceAll("|", "\\|").replaceAll("\n", " ")
}

function list(values: string[] | undefined, strip: RegExp): string {
  if (!values?.length) {
    return "—"
  }

  return values.map((value) => `\`${value.replace(strip, "")}\``).join(", ")
}

const rows = items.map((item) =>
  [
    `\`${item.name}\``,
    TYPE_LABELS[item.type] ?? item.type,
    cell(item.description),
    list(item.registryDependencies, /^@rc\//),
    list(item.dependencies, /(?<=.)@[^@]*$/),
  ].join(" | ")
)

const catalog = `# Catalogue du registre \`@rc\`

Généré par \`bun run catalog\` depuis \`registry.json\` : ne pas éditer à la main.
Installer un élément : \`bunx shadcn@latest add @rc/<nom>\` (voir README.md).

| Nom | Type | Rôle | Dépendances @rc | Paquets npm |
| --- | --- | --- | --- | --- |
${rows.map((row) => `| ${row} |`).join("\n")}
`

await Bun.write(join(root, "CATALOG.md"), catalog)
console.log(`CATALOG.md: ${items.length} items`)
