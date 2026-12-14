import { createInterface } from "node:readline/promises"

import { booleanFlag } from "../lib/args"
import { projectCliAccess } from "../lib/cli-access"
import type { DatabaseCommand, LoadedConfig } from "../lib/config"
import {
  assertLocalTarget,
  currentGitBranch,
  databaseConfigOf,
  type DatabaseTarget,
  deleteFeatureBranch,
  migrateCommand,
  productionLabel,
  runDatabaseCommand,
  seedCommand,
  targetEnv,
  writeDevEnv,
} from "../lib/database"
import { runCommand } from "../lib/process"
import { wranglerAuth } from "../lib/wrangler-auth"
import { type Command, type CommandContext, loadProjectConfig } from "./context"

const PRODUCTION_DETAILS =
  "Avec --production, vise la base de production : terminal interactif obligatoire, nom du projet de production à taper, chaîne de connexion lue par neonctl sur la branche main du projet database.neon.production (jamais depuis le fichier env)."

async function confirmProduction(
  loaded: LoadedConfig,
  action: string
): Promise<void> {
  const name = productionLabel(loaded)

  if (!process.stdin.isTTY) {
    throw new Error(
      `Refus de ${action} la production sans terminal interactif.`
    )
  }

  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  const answer = await prompt.question(
    `Tu vas ${action} la base de PRODUCTION de ${name}.\nTape « ${name} » pour continuer : `
  )

  prompt.close()

  if (answer.trim() !== name) {
    throw new Error("Confirmation différente : rien n'a été modifié.")
  }
}

function targetOf(context: CommandContext): DatabaseTarget {
  return booleanFlag(context.args, "production") ? "production" : "local"
}

async function runOn(
  context: CommandContext,
  action: string,
  commandFor: (loaded: LoadedConfig, target: DatabaseTarget) => DatabaseCommand
): Promise<number> {
  const loaded = loadProjectConfig(context)
  const target = targetOf(context)

  if (target === "production") {
    await confirmProduction(loaded, action)
  }

  const auth = wranglerAuth(projectCliAccess(loaded.root, loaded.config))
  const env = targetEnv(loaded, target, runCommand, auth)

  return runDatabaseCommand(loaded, commandFor(loaded, target), env, runCommand)
}

export const dbEnv: Command = {
  usage: "rc db:env [branche-git]",
  summary:
    "écrit dans le fichier env local les chaînes de la branche Neon de dev de la branche git",
  details:
    "Projet Neon de dev (database.neon.devProjectName, défaut <production>-dev) : la branche git main ou master utilise development, toute autre branche feature/<branche>, créée depuis development pour featureBranchTtlDays jours. Une branche archivée est acceptée : elle se réveille à la première connexion. Écrit APP_ENV, DATABASE_URL (poolée), DATABASE_URL_UNPOOLED, NEON_BRANCH, NEON_PROJECT_ID et NEON_PROJECT_NAME. Sans effet avec provider d1.",
  run(context) {
    const loaded = loadProjectConfig(context)

    if (databaseConfigOf(loaded).provider !== "neon") {
      console.log(
        "  · provider d1 : rien à écrire, la base locale vit dans .wrangler."
      )

      return 0
    }

    const gitBranch =
      context.args.positionals[0] ?? currentGitBranch(loaded.root, runCommand)
    const branch = writeDevEnv(loaded, { gitBranch, runner: runCommand })

    console.log(`  ✓ fichier env écrit pour la branche Neon ${branch}`)

    return 0
  },
}

export const dbMigrate: Command = {
  usage: "rc db:migrate [--production]",
  summary: "applique les migrations à la base de dev, ou à la production",
  details: [
    "Lance database.migrate (défaut neon : bun x prisma migrate deploy dans packages/db ; défaut d1 : wrangler d1 migrations apply --local) avec DATABASE_URL et RC_DATABASE_TARGET. Réessaie tant que la base se réveille. Provider d1 en production : sans CLOUDFLARE_API_TOKEN, la commande reçoit CLI_CLOUDFLARE_TOKEN du projet Infisical partagé (et CLOUDFLARE_ACCOUNT_ID) s'il est lisible, sinon wrangler garde sa propre connexion.",
    PRODUCTION_DETAILS,
  ].join("\n"),
  run: (context) => runOn(context, "migrer", migrateCommand),
}

export const dbSeed: Command = {
  usage: "rc db:seed [--production]",
  summary: "lance le seed du projet sur la base de dev, ou sur la production",
  details: [
    "Lance database.seed avec DATABASE_URL, APP_ENV et RC_DATABASE_TARGET de la base visée.",
    PRODUCTION_DETAILS,
  ].join("\n"),
  run: (context) => runOn(context, "semer", (loaded) => seedCommand(loaded)),
}

export const dbGuard: Command = {
  usage: "rc db:guard",
  summary: "refuse une commande de base locale qui viserait la production",
  details:
    "Contrôle le fichier env local : APP_ENV=local, DATABASE_URL présente, ni la branche main de la base de dev, ni le projet ou le compute de production. À placer devant prisma migrate dev ou reset.",
  run(context) {
    assertLocalTarget(loadProjectConfig(context))

    return 0
  },
}

export const dbBranch: Command = {
  usage: "rc db:branch --delete [branche-git]",
  summary: "supprime la branche Neon feature/* d'une branche git",
  details:
    "Seules les branches feature/* du projet de dev sont supprimables ; elles expirent de toute façon au bout de featureBranchTtlDays jours.",
  run(context) {
    if (!booleanFlag(context.args, "delete")) {
      throw new Error("Précise l'action : rc db:branch --delete [branche-git].")
    }

    const loaded = loadProjectConfig(context)
    const gitBranch =
      context.args.positionals[0] ?? currentGitBranch(loaded.root, runCommand)
    const deleted = deleteFeatureBranch(loaded, gitBranch, runCommand)

    console.log(
      deleted
        ? `  ✓ branche Neon ${deleted} supprimée`
        : "  · aucune branche Neon à supprimer"
    )

    return 0
  },
}
