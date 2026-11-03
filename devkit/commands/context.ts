import type { ParsedArgs } from "../lib/args"
import { stringFlag } from "../lib/args"
import { type LoadedConfig, loadConfig } from "../lib/config"

export interface CommandContext {
  args: ParsedArgs
  root: string
}

export interface Command {
  usage: string
  summary: string
  details?: string
  valueFlags?: string[]
  run: (context: CommandContext) => number | Promise<number>
}

export function loadProjectConfig(context: CommandContext): LoadedConfig {
  return loadConfig({
    root: context.root,
    config: stringFlag(context.args, "config"),
  })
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
