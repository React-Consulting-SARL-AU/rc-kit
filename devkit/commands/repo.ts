import { readFileSync } from "node:fs"
import path from "node:path"

import { listFlag, stringFlag } from "../lib/args"
import { HEADER_MAX_LENGTH, lintCommitMessage } from "../lib/commit-message"
import { unboundReactErrors } from "../lib/unbound-identifier"
import { pruneWorkerServerAssets } from "../lib/prune-server-assets"
import {
  ARTIFACT_DIRS,
  artifactErrors,
  scanArtifacts,
  workerModules,
} from "../lib/worker-artifacts"
import type { Command } from "./context"

export const checkCommitMessage: Command = {
  usage: "rc check:commit-message <fichier-du-message>",
  summary: "vérifie l'en-tête d'un message de commit (Conventional Commits)",
  details: `Pour le hook commit-msg : \`rc check:commit-message "$1"\`. Seul l'en-tête est contrôlé : \`type(scope): sujet\`, type en minuscules parmi build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test, sujet non vide, ni start-case, PascalCase ou majuscules, sans point final, ${HEADER_MAX_LENGTH} caractères au plus. Les messages générés par git (merge, revert, fixup!, squash!) passent. Sans rc.config.json.`,
  cwdRoot: true,
  run(context) {
    const [messageFile] = context.args.positionals

    if (!messageFile) {
      throw new Error("Usage : rc check:commit-message <fichier-du-message>")
    }

    const errors = lintCommitMessage(readFileSync(messageFile, "utf8"))

    if (errors.length === 0) {
      return 0
    }

    for (const error of errors) {
      console.error(`✖ ${error}`)
    }

    console.error(
      "\nAttendu : `type(scope): sujet`, par exemple `fix(api): refuse une invitation expirée`."
    )

    return 1
  },
}

export const checkWorkerBundle: Command = {
  usage: "rc check:worker-bundle --directory <sortie de wrangler --outdir>",
  summary: "refuse un bundle Worker qui lèverait « React is not defined »",
  details:
    "Parcourt les modules .js, .mjs et .cjs du dossier et signale chaque référence à React que rien ne lie (JSX classique : React.createElement sans import). À lancer après `wrangler deploy --dry-run --outdir dist`. Sans rc.config.json.",
  valueFlags: ["directory"],
  cwdRoot: true,
  run(context) {
    const directory = stringFlag(context.args, "directory")

    if (!directory) {
      throw new Error(
        "Usage : rc check:worker-bundle --directory <sortie de wrangler --outdir>"
      )
    }

    const resolved = path.resolve(directory)
    const modules = workerModules(resolved)

    if (modules.length === 0) {
      console.error(`Aucun module JavaScript dans ${resolved}`)
      return 1
    }

    const errors = unboundReactErrors(modules)

    for (const error of errors) {
      console.error(
        `Le bundle Worker lèverait « React is not defined » : ${error}`
      )
    }

    if (errors.length > 0) {
      return 1
    }

    console.log(
      `Bundle Worker sans React non lié (${modules.length} modules dans ${resolved})`
    )

    return 0
  },
}

export const checkArtifacts: Command = {
  usage: "rc check:artifacts [--directory <sortie>]…",
  summary: "contrôle les artefacts de build d'un Worker avant déploiement",
  details: `Depuis le dossier de l'app, après le build. Échoue si un artefact contient la valeur d'un secret (variables d'environnement et fichiers .env* dont la clé évoque SECRET, TOKEN, PASSWORD, PRIVATE_KEY, DATABASE_URL…, hors VITE_ et PUBLIC_), si un Worker dépasse 48 MiB non compressé (Cloudflare refuse 64 MiB) ou si son entrée dépasse 2 MiB (limite de démarrage d'1 s), si \`client/\` publie des source maps, ou si un module référence React sans le lier. Dossiers scannés : ${ARTIFACT_DIRS.join(", ")}, ou chaque --directory. Sans rc.config.json.`,
  valueFlags: ["directory"],
  cwdRoot: true,
  run(context) {
    const directories = listFlag(context.args, "directory")
    const scan = scanArtifacts(
      context.root,
      process.env,
      directories.length > 0 ? directories : ARTIFACT_DIRS
    )

    for (const summary of scan.summaries) {
      console.log(summary)
    }

    const errors = artifactErrors(scan)

    for (const error of errors) {
      console.error(`Artefact Cloudflare : ${error}`)
    }

    if (errors.length > 0) {
      return 1
    }

    console.log("Contrôle des artefacts Cloudflare réussi.")

    return 0
  },
}

export const buildPruneAssets: Command = {
  usage: "rc build:prune-assets [--keep-env <VARIABLE>]",
  summary:
    "retire du build serveur les secrets écrits par Vite et les polices dupliquées",
  details:
    "Depuis le dossier de l'app, après `vp build`. Supprime dist/server/.dev.vars, que @cloudflare/vite-plugin écrit à chaque build avec les secrets de secrets.required en clair, et les .woff2 de dist/server/assets déjà présents dans dist/client/assets. RC_KEEP_DEV_VARS=1 (ou <VARIABLE>=1 avec --keep-env) garde le .dev.vars quand `vite preview` doit démarrer avec ces secrets. Sans rc.config.json.",
  valueFlags: ["keep-env"],
  cwdRoot: true,
  async run(context) {
    const keepEnv = stringFlag(context.args, "keep-env")
    const keepDevVars = ["RC_KEEP_DEV_VARS", keepEnv].some(
      (name) => name !== undefined && process.env[name] === "1"
    )
    const result = await pruneWorkerServerAssets({
      cwd: context.root,
      keepDevVars,
    })

    if (result.devVarsRemoved) {
      console.info(
        "dist/server/.dev.vars supprimé (secrets écrits par le build)."
      )
    }

    if (result.assetsRemoved > 0) {
      console.info(
        `${result.assetsRemoved} fichiers d'assets dupliqués côté serveur supprimés.`
      )
    }

    return 0
  },
}
