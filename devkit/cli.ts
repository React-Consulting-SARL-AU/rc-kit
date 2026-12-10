#!/usr/bin/env bun
import { resolve } from "node:path"

import { buildSha, ciOnly, sentrySourcemaps } from "./commands/build"
import { audit, checkDeployConfig, checkNaming } from "./commands/checks"
import type { Command } from "./commands/context"
import { dbBranch, dbEnv, dbGuard, dbMigrate, dbSeed } from "./commands/db"
import { deploy } from "./commands/deploy"
import { dev } from "./commands/dev"
import { doctor } from "./commands/doctor"
import { i18nMerge } from "./commands/i18n"
import { kitMigrate } from "./commands/kit"
import { newProject } from "./commands/new"
import { checkPrismaClientCommand, checkPrismaPatch } from "./commands/prisma"
import { registry } from "./commands/registry"
import {
  buildPruneAssets,
  checkArtifacts,
  checkCommitMessage,
  checkWorkerBundle,
} from "./commands/repo"
import { secretsCheck, secretsPull, secretsPush } from "./commands/secrets"
import { booleanFlag, parseArgs, stringFlag } from "./lib/args"
import { ConfigError, findProjectRoot } from "./lib/config"

const COMMANDS: Record<string, Command> = {
  "secrets:pull": secretsPull,
  "secrets:push": secretsPush,
  "secrets:check": secretsCheck,
  "db:env": dbEnv,
  "db:migrate": dbMigrate,
  "db:seed": dbSeed,
  "db:guard": dbGuard,
  "db:branch": dbBranch,
  deploy,
  "build:sha": buildSha,
  "ci:only": ciOnly,
  "sentry:sourcemaps": sentrySourcemaps,
  dev,
  "check:naming": checkNaming,
  "check:deploy-config": checkDeployConfig,
  "check:commit-message": checkCommitMessage,
  "check:worker-bundle": checkWorkerBundle,
  "check:artifacts": checkArtifacts,
  "check:prisma-client": checkPrismaClientCommand,
  "check:prisma-patch": checkPrismaPatch,
  "build:prune-assets": buildPruneAssets,
  "i18n:merge": i18nMerge,
  audit,
  doctor,
  "kit:migrate": kitMigrate,
  registry,
  new: newProject,
}

const GLOBAL_VALUE_FLAGS = ["config", "root"]

function help(): string {
  const width = Math.max(...Object.keys(COMMANDS).map((name) => name.length))

  return [
    "rc : outillage commun des projets Cloudflare Workers (@react-consulting/rc-kit)",
    "",
    "Usage : rc <commande> [arguments] [--config <rc.config.json>] [--root <dossier>]",
    "",
    "Commandes :",
    ...Object.entries(COMMANDS).map(
      ([name, command]) => `  ${name.padEnd(width)}  ${command.summary}`
    ),
    "",
    "Options globales :",
    "  --config <chemin>  rc.config.json à lire (défaut : <root>/rc.config.json)",
    "  --root <dossier>   racine du projet (défaut : dossier courant)",
    "  -h, --help         aide générale, ou d'une commande : rc <commande> --help",
  ].join("\n")
}

function commandHelp(command: Command): string {
  return [
    `Usage : ${command.usage}`,
    "",
    command.summary,
    ...(command.details ? ["", command.details] : []),
  ].join("\n")
}

export async function main(argv: string[]): Promise<number> {
  const [name, ...rest] = argv

  if (!name || name === "--help" || name === "-h" || name === "help") {
    console.log(help())
    return 0
  }

  const command = COMMANDS[name]

  if (!command) {
    console.error(`Commande inconnue « ${name} ».\n\n${help()}`)
    return 1
  }

  try {
    const args = parseArgs(rest, [
      ...GLOBAL_VALUE_FLAGS,
      ...(command.valueFlags ?? []),
    ])

    if (booleanFlag(args, "help")) {
      console.log(commandHelp(command))
      return 0
    }

    return await command.run({
      args,
      root: command.cwdRoot
        ? resolve(stringFlag(args, "root") ?? process.cwd())
        : findProjectRoot(stringFlag(args, "root") ?? process.cwd()),
    })
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(
        [error.message, ...error.details.map((detail) => `  ${detail}`)].join(
          "\n"
        )
      )
    } else {
      console.error(error instanceof Error ? error.message : String(error))
    }

    return 1
  }
}

if (import.meta.main) {
  process.exit(await main(process.argv.slice(2)))
}
