import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"

import type { PrismaConfig } from "./config"
import { DEFAULT_PRISMA_DIR } from "./prisma-freshness"

export const DEFAULT_RUNTIME_SPECIFIER =
  "@prisma/client/runtime/wasm-compiler-edge.mjs"

export interface PatchResult {
  ok: boolean
  message: string
}

export function checkPrismaRuntimePatch(
  root: string,
  prisma: PrismaConfig | undefined
): PatchResult {
  const patch = prisma?.runtimePatch

  if (!patch) {
    throw new Error("`prisma.runtimePatch.markers` manque dans rc.config.json.")
  }

  const specifier = patch.specifier ?? DEFAULT_RUNTIME_SPECIFIER
  const path = createRequire(
    join(root, prisma?.dir ?? DEFAULT_PRISMA_DIR, "package.json")
  ).resolve(specifier)

  if (!existsSync(path)) {
    return {
      ok: false,
      message: `Garde du patch du runtime Prisma : ${path} est introuvable.`,
    }
  }

  const source = readFileSync(path, "utf8")
  const missing = patch.markers.filter((marker) => !source.includes(marker))

  if (missing.length === 0) {
    return {
      ok: true,
      message: "Le patch du runtime Prisma est bien appliqué.",
    }
  }

  return {
    ok: false,
    message: [
      `Garde du patch du runtime Prisma : le marqueur ${missing.map((marker) => `\`${marker}\``).join(" et ")} est absent de ${specifier}.`,
      "Le patch ne s'applique plus au `@prisma/client` installé : le client retombe sur le décodage synchrone du graphe de paramétrage et le polyfill `Buffer` en JS (~80 ms de CPU par isolate).",
      `Repatche le runtime (\`bun patch @prisma/client\`)${patch.hint ? ` : ${patch.hint}` : ""}.`,
    ].join("\n"),
  }
}
