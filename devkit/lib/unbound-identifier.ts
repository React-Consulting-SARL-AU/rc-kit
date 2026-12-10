import { readFileSync } from "node:fs"

export interface UnboundReference {
  snippet: string
}

const SNIPPET_RADIUS = 60

function markerFor(name: string): string {
  return `__rc_unbound_${name}_marker__`
}

function snippetAround(
  output: string,
  index: number,
  marker: string,
  name: string
): string {
  return output
    .slice(
      Math.max(0, index - SNIPPET_RADIUS),
      index + marker.length + SNIPPET_RADIUS
    )
    .replaceAll(marker, name)
    .replaceAll("\n", " ")
}

// `define` ne réécrit que les références au global libre, jamais un nom lié, une propriété ou une chaîne.
export function findUnboundReferences(
  source: string,
  name: string
): UnboundReference[] {
  if (!source.includes(name)) {
    return []
  }

  const marker = markerFor(name)
  const transpiler = new Bun.Transpiler({
    deadCodeElimination: false,
    define: { [name]: marker },
    loader: "js",
    trimUnusedImports: false,
  })
  const output = transpiler.transformSync(source)
  const references: UnboundReference[] = []
  let index = output.indexOf(marker)

  while (index !== -1) {
    const isTypeofProbe = /typeof\s*$/.test(
      output.slice(Math.max(0, index - 12), index)
    )

    if (!isTypeofProbe) {
      references.push({ snippet: snippetAround(output, index, marker, name) })
    }

    index = output.indexOf(marker, index + marker.length)
  }

  return references
}

export function unboundReactErrors(files: string[]): string[] {
  return files.flatMap((file) =>
    findUnboundReferences(readFileSync(file, "utf8"), "React").map(
      (reference) =>
        `${file} référence React sans que rien ne le lie (JSX classique ?) : …${reference.snippet}…`
    )
  )
}
