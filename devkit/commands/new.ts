import { resolve } from "node:path"

import { booleanFlag, stringFlag } from "../lib/args"
import { KIT_PACKAGE } from "../lib/kit-package"
import { KIT_VERSION } from "../lib/kit-version"
import { TEMPLATE_DIR } from "../lib/paths"
import { runCommand } from "../lib/process"
import { finishProject, scaffold, titleFromSlug } from "../lib/scaffold"
import type { Command } from "./context"

export const newProject: Command = {
  usage:
    'rc new <dossier> --name <slug> --prefix <pfx> --account <entité> --account-id <id> [--title "..."] [--sentry-org <org>] [--kit-spec <spec> | --kit-path <clone>] [--no-install]',
  summary: "crée un projet depuis le modèle du kit",
  cwdRoot: true,
  details: `Copie le modèle (sans node_modules, .turbo, .wrangler, dist, .output, .tanstack, bun.lock ni secrets locaux) et remplace les jetons : préfixe tpl-, scope @tpl/, slug rc-template, titre RC Template, account_id (--account-id, ou CLOUDFLARE_ACCOUNT_ID). ${KIT_PACKAGE} est déclaré en ^<version du kit qui lance rc new>, ou --kit-spec, ou un lien vers un clone (--kit-path, pour tester un kit non publié). rc.config.json reçoit le $schema du paquet, kit: >=<version> et sentry.org (--sentry-org). Refuse un dossier non vide ; l'unicité du préfixe se vérifie à la main avant. Lance ensuite bun install puis bun run format ; --no-install affiche ces deux commandes au lieu de les lancer.`,
  valueFlags: [
    "name",
    "prefix",
    "title",
    "account",
    "account-id",
    "sentry-org",
    "kit-spec",
    "kit-path",
    "template",
  ],
  run(context) {
    const [dir] = context.args.positionals
    const slug = stringFlag(context.args, "name")
    const prefix = stringFlag(context.args, "prefix")
    const account = stringFlag(context.args, "account")

    if (!(dir && slug && prefix && account)) {
      throw new Error(
        "Usage : rc new <dossier> --name <slug> --prefix <pfx> --account <entité> --account-id <id>"
      )
    }

    const targetDir = resolve(dir)
    const kitPath = stringFlag(context.args, "kit-path")
    const written = scaffold({
      templateDir: resolve(
        stringFlag(context.args, "template") ?? TEMPLATE_DIR
      ),
      targetDir,
      kitPath: kitPath ? resolve(kitPath) : undefined,
      kitSpec: stringFlag(context.args, "kit-spec"),
      kitVersion: KIT_VERSION,
      slug,
      prefix,
      title: stringFlag(context.args, "title") ?? titleFromSlug(slug),
      account,
      sentryOrg: stringFlag(context.args, "sentry-org"),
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
        `  2. Crée le projet Infisical ${slug} (environnements dev et prod) ou demande son identifiant, écris-le dans infisical.projectId de ${dir}/rc.config.json.`,
        `  3. Vérifie sentry.org dans ${dir}/rc.config.json (--sentry-org, organisation Sentry de l'entité), puis cd ${dir} && bun run dev.`,
      ].join("\n")
    )

    return finished ? 0 : 1
  },
}
