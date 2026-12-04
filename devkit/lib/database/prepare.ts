import type { LoadedConfig } from "../config"
import type { Runner } from "../process"
import {
  currentGitBranch,
  databaseConfigOf,
  migrateCommand,
  runDatabaseCommand,
  targetEnv,
  writeDevEnv,
} from "./index"

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function prepareDevDatabase(
  loaded: LoadedConfig,
  runner: Runner,
  warn: (message: string) => void = console.warn
): boolean {
  if (databaseConfigOf(loaded).provider === "neon") {
    try {
      const branch = writeDevEnv(loaded, {
        gitBranch: currentGitBranch(loaded.root, runner),
        runner,
      })

      console.log(`  ✓ base de dev : branche Neon ${branch}`)
    } catch (error) {
      warn(
        `Base de dev non rafraîchie : ${errorMessage(error)}\n  → Les chaînes déjà présentes dans le fichier env sont gardées.`
      )
    }
  }

  try {
    const exitCode = runDatabaseCommand(
      loaded,
      migrateCommand(loaded, "local"),
      targetEnv(loaded, "local", runner),
      runner
    )

    if (exitCode === 0) {
      return true
    }

    warn("Migrations de dev non appliquées : voir la sortie ci-dessus.")
  } catch (error) {
    warn(`Migrations de dev non appliquées : ${errorMessage(error)}`)
  }

  return false
}
