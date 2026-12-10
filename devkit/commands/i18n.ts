import { booleanFlag } from "../lib/args"
import { mergeCatalogs } from "../lib/i18n-merge"
import { type Command, loadProjectConfig } from "./context"

export const i18nMerge: Command = {
  usage: "rc i18n:merge [--check] [--force]",
  summary:
    "fusionne les catalogues de messages sources en un fichier par langue",
  details:
    "Lit i18n.messages/<locale>/**/index.json (un dossier par espace de noms), y ajoute les catalogues d'i18n.extraSources et écrit i18n.outputs[].path/messages-<locale>.json, avec les espaces de noms d'include ou sans ceux d'exclude. N'écrit que si une source est plus récente qu'une sortie ; --force (ou CI=true) réécrit tout. --check n'écrit rien et échoue en listant les sorties qui diffèrent des sources.",
  run: async (context) => {
    const loaded = loadProjectConfig(context)
    const { i18n } = loaded.config

    if (!i18n) {
      throw new Error("La clé `i18n` manque dans rc.config.json.")
    }

    const check = booleanFlag(context.args, "check")
    const result = await mergeCatalogs({
      root: loaded.root,
      config: i18n,
      check,
      force: booleanFlag(context.args, "force") || process.env.CI === "true",
    })

    if (result.stale.length > 0) {
      console.error(
        `Les catalogues fusionnés diffèrent des sources (édite les sources, puis lance \`rc i18n:merge --force\`) :\n${result.stale.map((target) => `- ${target}`).join("\n")}`
      )

      return 1
    }

    return 0
  },
}
