import { booleanFlag } from "../lib/args"
import { migrateToKitPackage } from "../lib/kit-migrate"
import { KIT_PACKAGE } from "../lib/kit-package"
import { KIT_VERSION } from "../lib/kit-version"
import type { Command } from "./context"

export const kitMigrate: Command = {
  usage: "rc kit:migrate [--dry-run]",
  summary: `fait passer un projet de l'ancien clone voisin au paquet ${KIT_PACKAGE}`,
  details: `Remplace @rc/kit (lien vers un clone) par ${KIT_PACKAGE}@^${KIT_VERSION} dans chaque package.json (catalog compris) et l'ajoute aux apps dont les scripts lancent rc ; réécrit les imports @rc/kit/*, l'import des règles de CLAUDE.md et AGENTS.md, le $schema et la clé kit de rc.config.json ; retire scripts/ensure-rc-kit.ts et les hooks preinstall/postinstall ; remplace scripts/on-workers-ci.ts, upload-sourcemaps.ts, build-commit-sha.ts et deployed-public-env.ts par rc ci:only, rc sentry:sourcemaps et ${KIT_PACKAGE}/build quand plus rien d'autre ne s'en sert ; rc op:sync devient rc secrets:pull. Les workflows GitHub et les réglages Workers Builds sont signalés, pas modifiés. --dry-run liste sans écrire.`,
  run(context) {
    const dryRun = booleanFlag(context.args, "dry-run")
    const result = migrateToKitPackage({
      root: context.root,
      kitVersion: KIT_VERSION,
      dryRun,
    })

    if (result.changes.length === 0) {
      console.log("Rien à migrer.")
    }

    for (const change of result.changes) {
      console.log(
        `${change.action.padEnd(8)} ${change.file} : ${change.detail}`
      )
    }

    if (result.manual.length > 0) {
      console.log(
        [
          "",
          "À faire ensuite :",
          ...result.manual.map((line) => `  - ${line}`),
        ].join("\n")
      )
    }

    if (dryRun) {
      console.log("\n(--dry-run : aucun fichier modifié)")
    }

    return 0
  },
}
