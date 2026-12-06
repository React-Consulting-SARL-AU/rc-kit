import type { ParsedArgs } from "../lib/args"
import { stringFlag } from "../lib/args"
import { ConfigError, type LoadedConfig, loadConfig } from "../lib/config"
import { kitVersionError } from "../lib/kit-version"

export interface CommandContext {
  args: ParsedArgs
  root: string
}

export interface Command {
  usage: string
  summary: string
  details?: string
  valueFlags?: string[]
  cwdRoot?: boolean
  run: (context: CommandContext) => number | Promise<number>
}

export function loadProjectConfig(context: CommandContext): LoadedConfig {
  const loaded = loadConfig({
    root: context.root,
    config: stringFlag(context.args, "config"),
  })
  const versionError = kitVersionError(loaded.config.kit)

  if (versionError) {
    throw new ConfigError(versionError)
  }

  return loaded
}

export function environmentArg(
  value: string | undefined,
  fallback = "production"
): string {
  const environment = value ?? fallback

  if (!/^[a-z][a-z0-9-]*$/.test(environment)) {
    throw new Error(
      `« ${environment} » n'est pas une clé d'environnement Wrangler valide.`
    )
  }

  return environment
}
