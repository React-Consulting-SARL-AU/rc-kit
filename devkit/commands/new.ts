import { resolve } from "node:path"

import { booleanFlag, stringFlag } from "../lib/args"
import type { Account } from "../lib/naming"
import { KIT_VERSION } from "../lib/kit-version"
import { KIT_ROOT, TEMPLATE_DIR } from "../lib/paths"
import { runCommand } from "../lib/process"
import { finishProject, scaffold, titleFromSlug } from "../lib/scaffold"
import type { Command } from "./context"

export const newProject: Command = {
  usage:
    'rc new <dossier> --name <slug> --prefix <pfx> [--title "..."] [--account react-consulting|paperlessia] --account-id <id> [--kit-spec <spec>] [--no-install]',
  summary: "crée un projet depuis rc-kit/template",
  details:
    "Copie le modèle (sans node_modules, .turbo, .wrangler, dist, .output, .tanstack, bun.lock ni secrets locaux) et remplace les jetons : préfixe tpl-, scope @tpl/, slug rc-template, titre RC Template, account_id (--account-id, ou CLOUDFLARE_ACCOUNT_ID). @rc/kit pointe vers rc-kit en link: relatif (lien symbolique), ou vers --kit-spec ; l'import des règles du CLAUDE.md devient relatif au clone et rc.config.json reçoit kit: >=<version de rc-kit>. Refuse un dossier non vide ; l'unicité du préfixe se vérifie à la main avant. Lance ensuite bun install puis bun run format (les remplacements changent la longueur des lignes) ; --no-install affiche ces deux commandes au lieu de les lancer.",
  valueFlags: [
    "name",
    "prefix",
    "title",
    "account",
    "account-id",
    "kit-spec",
    "template",
  ],
  run(context) {
    const [dir] = context.args.positionals
    const slug = stringFlag(context.args, "name")
    const prefix = stringFlag(context.args, "prefix")

    if (!(dir && slug && prefix)) {
      throw new Error("Usage : rc new <dossier> --name <slug> --prefix <pfx>")
    }

    const targetDir = resolve(dir)
    const written = scaffold({
      templateDir: resolve(
        stringFlag(context.args, "template") ?? TEMPLATE_DIR
      ),
      targetDir,
      kitRoot: KIT_ROOT,
      kitSpec: stringFlag(context.args, "kit-spec"),
      kitVersion: KIT_VERSION,
      slug,
      prefix,
      title: stringFlag(context.args, "title") ?? titleFromSlug(slug),
      account: (stringFlag(context.args, "account") ??
        "react-consulting") as Account,
      accountId:
        stringFlag(context.args, "account-id") ??
        process.env.CLOUDFLARE_ACCOUNT_ID ??
        "",
    })

    console.log(`${written.length} fichier(s) écrit(s) dans ${targetDir}.`)

    const finished = finishProject({
      targetDir,
      install: !booleanFlag(context.args, "no-install"),
      runner: runCommand,
    })

    console.log(
      [
        "",
        "Ensuite :",
        `  1. Vérifie qu'aucun autre projet n'utilise déjà le préfixe ${prefix} avant de créer la moindre ressource.`,
        `  2. Crée le projet Infisical ${slug} (environnements dev et prod) ou demande son identifiant, écris-le dans infisical.projectId de ${dir}/rc.config.json, puis cd ${dir} && bun run dev.`,
      ].join("\n")
    )

    return finished ? 0 : 1
  },
}
