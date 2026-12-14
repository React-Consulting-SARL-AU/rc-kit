import { booleanFlag } from "../lib/args"
import {
  declaredBuildSecrets,
  planBuildVariables,
} from "../lib/build-variables"
import {
  accessReader,
  type CliAccess,
  cliAccessSources,
  projectCliAccess,
} from "../lib/cli-access"
import { appDir, type LoadedConfig, infisicalTarget } from "../lib/config"
import { syncDevSecrets } from "../lib/dev-secrets"
import { aliasedKeys, withEnvAliases } from "../lib/env-aliases"
import { readProjectSecrets } from "../lib/infisical"
import { runCommand } from "../lib/process"
import { type BuildPush, pushBuildVariables } from "../lib/push-build-variables"
import {
  listDeployedSecrets,
  routeSecrets,
  secretPayload,
  unroutedFields,
  wranglerTargetArgs,
} from "../lib/secrets"
import {
  CLOUDFLARE_TOKEN_ENV,
  cloudflareApiToken,
  wranglerAuth,
} from "../lib/wrangler-auth"
import { workerBuildsByAccount } from "../lib/workers-builds"
import {
  accountIdOf,
  declaredAccountId,
  type Deployment,
  deploymentOf,
  readWranglerConfig,
  requiredSecrets,
  wranglerConfigPath,
} from "../lib/wrangler"
import { type Command, environmentArg, loadProjectConfig } from "./context"

interface AppTarget {
  app: string
  dir: string
  configPath: string
  deployment: Deployment
  accountId?: string
}

function selectApps(
  loaded: LoadedConfig,
  selector: string | undefined
): string[] {
  if (!selector) {
    throw new Error(
      `Précise une app (${Object.keys(loaded.config.apps).join(", ")}) ou all.`
    )
  }

  if (selector === "all") {
    return Object.keys(loaded.config.apps)
  }

  appDir(loaded, selector)

  return [selector]
}

function appTarget(
  loaded: LoadedConfig,
  app: string,
  environment: string
): AppTarget {
  const dir = appDir(loaded, app)
  const config = readWranglerConfig(dir)
  const deployment = deploymentOf(
    config,
    environment,
    `${loaded.config.apps[app]?.path}/wrangler.jsonc`
  )

  return {
    app,
    dir,
    configPath: wranglerConfigPath(dir),
    deployment,
    accountId: declaredAccountId(config, deployment),
  }
}

interface PlannedBuildPush extends BuildPush {
  missing: string[]
}

function planBuildPush(
  loaded: LoadedConfig,
  target: AppTarget,
  values: Record<string, string>
): PlannedBuildPush[] {
  const plan = planBuildVariables(loaded.config, target.app, values)

  if (
    target.deployment.environment !== "production" ||
    Object.keys(plan.variables).length === 0
  ) {
    return []
  }

  return [
    {
      ...plan,
      worker: target.deployment.name,
      accountId: accountIdOf(readWranglerConfig(target.dir), target.deployment),
    },
  ]
}

async function sendBuildVariables(
  pushes: BuildPush[],
  access: CliAccess
): Promise<number> {
  if (pushes.length === 0) {
    return 0
  }

  const token = cloudflareApiToken(access)

  if (!token.ok) {
    console.error(
      `\nVariables de build non envoyées : aucun jeton Cloudflare (${CLOUDFLARE_TOKEN_ENV} absent de l'environnement, ${token.reason}). Jeton utilisateur avec Workers Builds Configuration : Edit et Workers Scripts : Read.`
    )
    return 1
  }

  const results = await pushBuildVariables(
    pushes,
    workerBuildsByAccount(token.value)
  )

  for (const { worker, unmanaged, error } of results) {
    if (error) {
      console.error(`${worker} : variables de build refusées. ${error}`)
      continue
    }

    console.log(
      `${worker} : variables de build à jour.${unmanaged.length > 0 ? ` Absentes de rc.config.json, laissées telles quelles : ${unmanaged.join(", ")}.` : ""}`
    )
  }

  return results.some((result) => result.error) ? 1 : 0
}

export const secretsPush: Command = {
  usage: "rc secrets:push <app|all> [env=production] [--dry-run] [--prune]",
  summary:
    "pousse les secrets Infisical sur le Worker, et ses variables de build",
  details:
    "Chaque Worker reçoit les clés de secrets.required de son env, plus celles de apps.<app>.optionalSecrets quand Infisical leur donne une valeur. En production, écrit aussi les variables de build Workers Builds déclarées par build et apps.<app>.build (vars versionnées, public et secrets lus dans Infisical), avec le jeton CLOUDFLARE_API_TOKEN de l'environnement, sinon CLI_CLOUDFLARE_TOKEN (environnement, projet Infisical partagé « React Consulting - Shared », puis environnement poussé du projet) ; elles servent au prochain build. wrangler reçoit le même jeton quand CLOUDFLARE_API_TOKEN n'est pas posé, sinon garde sa propre connexion. Les clés CLI_ ne partent jamais sur un Worker. Une clé requise vide ou absente d'Infisical arrête tout avant le moindre envoi. --prune supprime aussi les secrets du Worker qu'aucune des deux listes ne nomme. Lit l'environnement Infisical de l'environnement Wrangler (production → prod). Surcharges : INFISICAL_PROJECT_ID, INFISICAL_ENV_<ENV>.",
  async run(context) {
    const loaded = loadProjectConfig(context)
    const [selector, envArg] = context.args.positionals
    const environment = environmentArg(envArg)
    const dryRun = booleanFlag(context.args, "dry-run")
    const prune = booleanFlag(context.args, "prune")
    const targets = selectApps(loaded, selector).map((app) =>
      appTarget(loaded, app, environment)
    )
    const source = infisicalTarget(loaded.config, environment)
    const fetched = readProjectSecrets(source, loaded.root)

    if (!fetched.ok) {
      throw new Error(`Infisical : ${fetched.reason}\nRien n'a été poussé.`)
    }

    const read = {
      ...fetched,
      values: withEnvAliases(fetched.values, loaded.config.envAliases),
    }
    const access = accessReader([
      ...cliAccessSources({ root: loaded.root }),
      {
        label: `Infisical (projet, ${source.environment})`,
        read: () => read,
      },
    ])
    const auth = wranglerAuth(access)

    const routes = targets.map((target) =>
      routeSecrets({
        app: target.app,
        deployment: target.deployment,
        optionalSecrets: loaded.config.apps[target.app]?.optionalSecrets,
        values: read.values,
      })
    )
    const buildPushes = targets.flatMap((target) =>
      planBuildPush(loaded, target, read.values)
    )
    const missing = [
      ...routes,
      ...buildPushes.map((push) => ({
        ...push,
        worker: `${push.worker} (build)`,
      })),
    ].filter((entry) => entry.missing.length > 0)

    if (missing.length > 0) {
      throw new Error(
        `${missing.map((entry) => `${entry.worker} : ${entry.missing.join(", ")}`).join("\n")}\nrequis mais vide(s) ou absent(s) de l'environnement Infisical « ${source.environment} ». Rien n'a été poussé.`
      )
    }

    const declaredOptional = Object.values(loaded.config.apps).flatMap(
      (app) => app.optionalSecrets ?? []
    )
    const unrouted =
      selector === "all"
        ? unroutedFields(read.values, routes, [
            ...declaredOptional,
            ...declaredBuildSecrets(loaded.config),
            ...aliasedKeys(loaded.config.envAliases),
          ])
        : []

    if (unrouted.length > 0) {
      console.log(
        `Secrets de l'environnement Infisical « ${source.environment} » poussés sur aucun Worker : ${unrouted.join(", ")}\n  (à ajouter à secrets.required de env.${environment} ou à apps.<app>.optionalSecrets s'ils doivent partir).`
      )
    }

    for (const [index, route] of routes.entries()) {
      const target = targets[index] as AppTarget
      const kept = new Set([
        ...route.required,
        ...(loaded.config.apps[route.app]?.optionalSecrets ?? []),
      ])
      const stale = prune
        ? listDeployedSecrets({
            ...target,
            appDir: target.dir,
            runner: runCommand,
            env: auth(target.accountId),
          }).filter((key) => !kept.has(key))
        : []

      if (route.keys.length === 0 && stale.length === 0) {
        console.log(`${route.worker} : aucun secret à pousser.`)
        continue
      }

      console.log(
        `${route.worker} : ${route.required.length} requis + ${route.optional.length} optionnel(s) depuis Infisical « ${source.environment} »${dryRun ? " (dry run)" : ""}\n  ${route.keys.join(", ")}${stale.length > 0 ? `\n  supprimé(s) : ${stale.join(", ")}` : ""}`
      )

      if (dryRun) {
        continue
      }

      const result = runCommand(
        [
          "bun",
          "x",
          "wrangler",
          "secret",
          "bulk",
          ...wranglerTargetArgs(target.configPath, target.deployment),
        ],
        {
          cwd: target.dir,
          env: auth(target.accountId),
          input: JSON.stringify(secretPayload(route, read.values, stale)),
          inherit: true,
        }
      )

      if (result.exitCode !== 0) {
        throw new Error(
          `\`wrangler secret bulk\` a échoué pour ${route.worker}.`
        )
      }
    }

    for (const { worker, variables } of buildPushes) {
      console.log(
        `${worker} : ${Object.keys(variables).length} variable(s) de build${dryRun ? " (dry run)" : ""}\n  ${Object.keys(variables).join(", ")}`
      )
    }

    return dryRun ? 0 : sendBuildVariables(buildPushes, access)
  },
}

export const secretsCheck: Command = {
  usage: "rc secrets:check [env=production]",
  summary: "compare secrets.required aux secrets présents sur chaque Worker",
  details:
    "Lit `wrangler secret list` pour chaque app qui a ce déploiement. Échoue (code 1) si un secret requis manque ou si la liste est illisible (CLI non connectée, mauvais compte). Sans CLOUDFLARE_API_TOKEN, wrangler reçoit CLI_CLOUDFLARE_TOKEN du projet Infisical partagé s'il est lisible.",
  run(context) {
    const loaded = loadProjectConfig(context)
    const environment = environmentArg(context.args.positionals[0])
    const failures: string[] = []
    const auth = wranglerAuth(
      projectCliAccess(loaded.root, loaded.config, environment)
    )

    for (const app of Object.keys(loaded.config.apps)) {
      let target: AppTarget

      try {
        target = appTarget(loaded, app, environment)
      } catch (error) {
        console.log(
          `${app} : ignorée (${error instanceof Error ? error.message : String(error)})`
        )
        continue
      }

      const required = requiredSecrets(target.deployment.level)

      if (required.length === 0) {
        console.log(`${target.deployment.name} : aucun secret requis.`)
        continue
      }

      try {
        const deployed = new Set(
          listDeployedSecrets({
            ...target,
            appDir: target.dir,
            runner: runCommand,
            env: auth(target.accountId),
          })
        )
        const missing = required.filter((key) => !deployed.has(key))

        if (missing.length === 0) {
          console.log(
            `${target.deployment.name} : ${required.length} secret(s) requis présent(s).`
          )
        } else {
          failures.push(
            `${target.deployment.name} : manque ${missing.join(", ")} (rc secrets:push ${app} ${environment}).`
          )
        }
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error))
      }
    }

    if (failures.length > 0) {
      console.error(`\n${failures.join("\n")}`)
      return 1
    }

    return 0
  },
}

export const secretsPull: Command = {
  usage: "rc secrets:pull",
  summary: "écrit les secrets de dev (projet Infisical) dans les devEnvFiles",
  details:
    "Fusionne les secrets de l'environnement dev du projet Infisical (infisical.projectId) dans chaque devEnvFiles[] (filtre include/exclude, clés generate créées sur le poste). Sans la CLI `infisical` ou sans session, affiche un avis et sort en 0 : les fichiers existants restent tels quels. Surcharges : INFISICAL_PROJECT_ID, INFISICAL_ENV_DEV.",
  run(context) {
    const results = syncDevSecrets({ loaded: loadProjectConfig(context) })

    for (const result of results) {
      const generated =
        result.generated > 0 ? `, ${result.generated} générée(s)` : ""
      const status = result.changed ? "" : " (inchangé)"

      console.log(
        `  ${result.path} : ${result.synced} clé(s) synchronisée(s)${generated}${status}`
      )
    }

    return 0
  },
}
