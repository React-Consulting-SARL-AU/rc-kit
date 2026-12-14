import { booleanFlag } from "../lib/args"
import { projectCliAccess } from "../lib/cli-access"
import { appDir, deployOrder } from "../lib/config"
import { deployApp } from "../lib/deploy"
import { runCommand } from "../lib/process"
import { wranglerAuth } from "../lib/wrangler-auth"
import { type Command, environmentArg, loadProjectConfig } from "./context"

export const deploy: Command = {
  usage: "rc deploy <app|all> [env=production] [--dry-run]",
  summary:
    "build avec CLOUDFLARE_ENV, vérifie le Worker construit, puis wrangler deploy",
  details:
    "all déploie toutes les apps dans l'ordre de apps.*.dependsOn. Pour un build Vite (TanStack Start, Astro), le nom et l'environnement de dist/server/wrangler.json sont vérifiés avant wrangler deploy ; sinon wrangler deploy part de wrangler.jsonc avec --env. Refuse les ids factices hors --dry-run. Sans CLOUDFLARE_API_TOKEN, wrangler reçoit CLI_CLOUDFLARE_TOKEN du projet Infisical partagé (et CLOUDFLARE_ACCOUNT_ID de l'account_id du wrangler.jsonc) s'il est lisible, sinon garde sa propre connexion.",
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

    const auth = wranglerAuth(
      projectCliAccess(loaded.root, loaded.config, environment)
    )

    for (const app of apps) {
      const outcome = deployApp({
        app,
        appDir: appDir(loaded, app),
        environment,
        dryRun,
        runner: runCommand,
        auth,
      })

      console.log(
        `${app} : ${outcome.worker} ${dryRun ? "vérifié (dry run)" : "déployé"}.`
      )
    }

    return 0
  },
}
