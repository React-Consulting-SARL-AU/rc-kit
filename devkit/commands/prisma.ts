import { booleanFlag } from "../lib/args"
import { checkPrismaRuntimePatch } from "../lib/prisma-patch"
import { checkPrismaClient } from "../lib/prisma-freshness"
import { type Command, loadProjectConfig } from "./context"

export const checkPrismaClientCommand: Command = {
  usage: "rc check:prisma-client [--write]",
  summary: "refuse un client Prisma commité qui ne correspond plus au schéma",
  details:
    "Compare le schéma embarqué dans chaque client de prisma.clients (espaces normalisés, Prisma les réindente) à prisma.schema et la version qui l'a généré à @prisma/client installé. Avec prisma.stamp, compare aussi le sceau (schéma, versions de prisma et @prisma/client) ; --write l'écrit après régénération du client (`prisma generate`). Ne régénère jamais rien. Voir la clé prisma de docs/rc-config.md.",
  run(context) {
    const loaded = loadProjectConfig(context)
    const result = checkPrismaClient(loaded.root, loaded.config.prisma, {
      write: booleanFlag(context.args, "write"),
    })

    if (result.ok) {
      console.log(result.message)

      return 0
    }

    console.error(result.message)

    return 1
  },
}

export const checkPrismaPatch: Command = {
  usage: "rc check:prisma-patch",
  summary:
    "vérifie que le patch du runtime edge de @prisma/client est appliqué",
  details:
    "Cherche prisma.runtimePatch.markers dans le runtime résolu depuis prisma.dir. Un patch qui ne s'applique plus après une montée de version ferait retomber le client sur le décodage synchrone et le polyfill Buffer (~80 ms de CPU par isolate).",
  run(context) {
    const loaded = loadProjectConfig(context)
    const result = checkPrismaRuntimePatch(loaded.root, loaded.config.prisma)

    if (result.ok) {
      console.log(result.message)

      return 0
    }

    console.error(result.message)

    return 1
  },
}
