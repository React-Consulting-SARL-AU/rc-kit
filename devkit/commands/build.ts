import { existsSync } from "node:fs"
import { delimiter, join, resolve } from "node:path"

import { resolveBuildCommitSha } from "../../presets/build.js"
import { booleanFlag, listFlag, stringFlag } from "../lib/args"
import { runCommand } from "../lib/process"
import {
  isWorkersBuild,
  planSourcemaps,
  removeSourceMaps,
  sentryCliCommands,
} from "../lib/sourcemaps"
import { type Command, loadProjectConfig } from "./context"

function sentryCli(root: string): string | null {
  const bins = [process.cwd(), root].map((dir) =>
    join(dir, "node_modules", ".bin")
  )

  return Bun.which("sentry-cli", { PATH: bins.join(delimiter) })
}

export const buildSha: Command = {
  usage: "rc build:sha",
  summary:
    "écrit le commit du build en JSON, pour --define d'un build Wrangler",
  details:
    "Écrit WORKERS_CI_COMMIT_SHA, sinon le commit git du dossier courant, en littéral JSON (null hors dépôt). Usage : wrangler deploy --dry-run --define __RC_BUILD_SHA__:$(rc build:sha). Un build Vite lit plutôt resolveBuildCommitSha() de @react-consulting/rc-kit/build.",
  cwdRoot: true,
  run() {
    process.stdout.write(JSON.stringify(resolveBuildCommitSha()))
    return 0
  },
}

export const ciOnly: Command = {
  usage: "rc ci:only <script> [arguments…]",
  summary: "lance un script du package.json seulement dans Workers Builds",
  details:
    "Lance `bun run <script>` dans le dossier courant quand WORKERS_CI=1 (Workers Builds), sinon affiche qu'il est sauté et sort en 0. Sert aux migrations D1 appelées par build:cloudflare : un build local ne migre jamais.",
  cwdRoot: true,
  run(context) {
    const [script, ...rest] = context.args.positionals

    if (!script) {
      throw new Error("Usage : rc ci:only <script du package.json>")
    }

    if (!isWorkersBuild(process.env)) {
      console.log(`Hors Workers Builds : « ${script} » n'est pas lancé.`)
      return 0
    }

    return runCommand(["bun", "run", script, ...rest], { inherit: true })
      .exitCode
  },
}

export const sentrySourcemaps: Command = {
  usage:
    "rc sentry:sourcemaps --app <app> --directory <sortie> [--directory <sortie>] [--delete-maps]",
  summary: "envoie les source maps d'un build à Sentry (release = commit)",
  details:
    "À la fin de build:cloudflare, depuis le dossier de l'app. Lit sentry.org, sentry.url et sentry.projects.<app> de rc.config.json, injecte les identifiants de débogage puis envoie les maps sous la release du commit (WORKERS_CI_COMMIT_SHA, sinon git). Sans SENTRY_AUTH_TOKEN : saute l'envoi en local, échoue dans Workers Builds. Un envoi refusé par Sentry n'arrête qu'un build de Workers Builds ; en local il est signalé et le build continue. --delete-maps supprime ensuite les .map, envoyées ou non (à mettre sur les assets publics). Demande @sentry/cli dans l'app.",
  valueFlags: ["app", "directory"],
  run(context) {
    const loaded = loadProjectConfig(context)
    const app = stringFlag(context.args, "app")
    const directories = listFlag(context.args, "directory").map((dir) =>
      resolve(dir)
    )

    if (!app || directories.length === 0) {
      throw new Error(
        `Usage : rc sentry:sourcemaps --app <${Object.keys(loaded.config.apps).join("|")}> --directory <sortie>`
      )
    }

    const missing = directories.filter((dir) => !existsSync(dir))

    if (missing.length > 0) {
      throw new Error(`Sortie de build absente : ${missing.join(", ")}`)
    }

    const plan = planSourcemaps({
      sentry: loaded.config.sentry,
      app,
      release: resolveBuildCommitSha(context.root),
      env: process.env,
    })

    if (plan.action === "fail") {
      throw new Error(`[sourcemaps] ${plan.reason}`)
    }

    if (plan.action === "skip") {
      console.log(`[sourcemaps] ${plan.reason}`)
    } else {
      const binary = sentryCli(context.root)

      if (!binary) {
        throw new Error(
          "[sourcemaps] sentry-cli introuvable : déclare @sentry/cli dans l'app construite."
        )
      }

      const failed = sentryCliCommands(
        plan,
        loaded.config.sentry?.org ?? "",
        directories
      ).find(
        (args) =>
          runCommand([binary, ...args], {
            env: { SENTRY_URL: plan.url },
            inherit: true,
          }).exitCode !== 0
      )

      if (failed && isWorkersBuild(process.env)) {
        throw new Error(
          `[sourcemaps] sentry-cli ${failed[0]} ${failed[1]} a échoué.`
        )
      }

      console.log(
        failed
          ? `[sourcemaps] sentry-cli ${failed[0]} ${failed[1]} a échoué : envoi abandonné, le build local continue (vérifie SENTRY_AUTH_TOKEN et sentry.org).`
          : `[sourcemaps] ${plan.project}@${plan.release} envoyé à Sentry.`
      )
    }

    if (booleanFlag(context.args, "delete-maps")) {
      const removed = directories.reduce(
        (count, dir) => count + removeSourceMaps(dir),
        0
      )

      console.log(`[sourcemaps] ${removed} fichier(s) .map supprimé(s).`)
    }

    return 0
  },
}
