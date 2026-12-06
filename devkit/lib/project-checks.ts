import { relative } from "node:path"

import { appDir, type LoadedConfig } from "./config"
import { checkDeployConfig, type DeployConfigReport } from "./deploy-config"
import { toPosixPath } from "./kit-package"
import { checkWranglerNaming, type NamingResult } from "./naming"
import { readWranglerConfig, wranglerConfigPath } from "./wrangler"

export interface AppCheck<T> {
  app: string
  file: string
  result?: T
  error?: string
}

function eachApp<T>(
  loaded: LoadedConfig,
  check: (app: string, dir: string, file: string) => T
): AppCheck<T>[] {
  return Object.keys(loaded.config.apps).map((app) => {
    const dir = appDir(loaded, app)

    try {
      const file = toPosixPath(relative(loaded.root, wranglerConfigPath(dir)))

      return { app, file, result: check(app, dir, file) }
    } catch (error) {
      return {
        app,
        file: toPosixPath(relative(loaded.root, dir)),
        error: error instanceof Error ? error.message : String(error),
      }
    }
  })
}

function projectAccountId(loaded: LoadedConfig): string | undefined {
  for (const app of Object.keys(loaded.config.apps)) {
    try {
      const accountId = readWranglerConfig(appDir(loaded, app)).account_id

      if (accountId) {
        return accountId
      }
    } catch {
      // eachApp signale déjà la config illisible.
      continue
    }
  }

  return undefined
}

export function namingForProject(
  loaded: LoadedConfig
): AppCheck<NamingResult>[] {
  const { config } = loaded
  const accountId = projectAccountId(loaded)

  return eachApp(loaded, (app, dir, file) =>
    checkWranglerNaming(readWranglerConfig(dir), {
      prefix: config.prefix,
      accountId,
      role: app,
      project: config.project,
      legacy: config.naming?.legacy,
      externalWorkers: config.naming?.externalWorkers,
      clients: config.naming?.clients,
      file,
    })
  )
}

export function deployConfigForProject(
  loaded: LoadedConfig,
  strict: boolean
): AppCheck<DeployConfigReport>[] {
  return eachApp(loaded, (app, dir, file) =>
    checkDeployConfig(readWranglerConfig(dir), {
      strict,
      file,
      optionalSecrets: loaded.config.apps[app]?.optionalSecrets,
      localOnlyBindings: loaded.config.apps[app]?.localOnlyBindings,
    })
  )
}
