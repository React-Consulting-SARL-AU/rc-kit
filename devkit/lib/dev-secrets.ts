import { randomBytes } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"

import { type LoadedConfig, infisicalTarget } from "./config"
import { withEnvAliases } from "./env-aliases"
import { applyEnvValues, isWritableEnvValue, parseEnvFile } from "./env-file"
import { filterKeys } from "./glob"
import { readProjectSecrets } from "./infisical"
import { type Runner, runCommand } from "./process"

export interface SyncInput {
  loaded: LoadedConfig
  runner?: Runner
  env?: Record<string, string | undefined>
  home?: string
  log?: (line: string) => void
  generateSecret?: () => string
}

export interface SyncedFile {
  path: string
  synced: number
  generated: number
  changed: boolean
}

export function randomSecret(): string {
  return randomBytes(32).toString("base64")
}

export function syncDevSecrets(input: SyncInput): SyncedFile[] {
  const log = input.log ?? console.log
  const { config, root } = input.loaded
  const files = config.devEnvFiles ?? []

  if (files.length === 0) {
    log("Infisical : aucun devEnvFiles dans rc.config.json, rien à écrire.")
    return []
  }

  const target = infisicalTarget(config, "dev", input.env)
  const secrets = readProjectSecrets(target, root, {
    runner: input.runner ?? runCommand,
    env: input.env,
    home: input.home,
  })
  const values: Record<string, string> = {}

  if (secrets.ok) {
    for (const [key, value] of Object.entries(
      withEnvAliases(secrets.values, config.envAliases)
    )) {
      if (isWritableEnvValue(value)) {
        values[key] = value
      } else {
        log(
          `Infisical : ${key} ignorée, sa valeur tient sur plusieurs lignes ou mélange tous les guillemets.`
        )
      }
    }
  } else {
    log(
      `Infisical : ${secrets.reason}\n  Les fichiers existants restent tels quels.`
    )
  }

  return files.flatMap((file) => {
    const path = resolve(root, file.path)

    if (!existsSync(dirname(path))) {
      log(`Infisical : ${file.path} ignoré, le dossier n'existe pas.`)
      return []
    }

    const before = existsSync(path) ? readFileSync(path, "utf8") : ""
    const synced = filterKeys(values, file.include, file.exclude)
    const current = parseEnvFile(before)
    const missing = (file.generate ?? []).filter(
      (key) => !(synced[key] || current.get(key))
    )
    const generated = Object.fromEntries(
      missing.map((key) => [key, (input.generateSecret ?? randomSecret)()])
    )
    const after = applyEnvValues(
      applyEnvValues(before, synced),
      generated,
      true
    )
    const changed = after !== before

    if (changed) {
      writeFileSync(path, after)
    }

    return [
      {
        path: file.path,
        synced: Object.keys(synced).length,
        generated: missing.length,
        changed,
      },
    ]
  })
}
