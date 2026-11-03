import { booleanFlag } from "../lib/args"
import { appDir, deployOrder } from "../lib/config"
import { deployApp } from "../lib/deploy"
import { runCommand } from "../lib/process"
import { type Command, environmentArg, loadProjectConfig } from "./context"

export const deploy: Command = {
  usage: "rc deploy <app|all> [env=production] [--dry-run]",
  summary:
    "build avec CLOUDFLARE_ENV, vérifie le Worker construit, puis wrangler deploy",
  details:
    "all déploie toutes les apps dans l'ordre de apps.*.dependsOn. Pour un build Vite (TanStack Start, Astro), le nom et l'environnement de dist/server/wrangler.json sont vérifiés avant wrangler deploy ; sinon wrangler deploy part de wrangler.jsonc avec --env. Refuse les ids factices hors --dry-run.",
  run(context) {
    const loaded = loadProjectConfig(context)
    const [selector, envArg] = context.args.positionals
    const environment = environmentArg(envArg)
    const dryRun = booleanFlag(context.args, "dry-run")

    if (!selector) {
      throw new Error(
        `Précise une app (${Object.keys(loaded.config.apps).join(", ")}) ou all.`
      )
    }

    const apps =
      selector === "all"
        ? deployOrder(loaded.config.apps, Object.keys(loaded.config.apps))
        : [selector]

    for (const app of apps) {
      const outcome = deployApp({
        app,
        appDir: appDir(loaded, app),
        environment,
        dryRun,
        runner: runCommand,
      })

      console.log(
        `${app} : ${outcome.worker} ${dryRun ? "vérifié (dry run)" : "déployé"}.`
      )
    }

    return 0
  },
}
