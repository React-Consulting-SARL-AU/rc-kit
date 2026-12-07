import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { booleanFlag } from "../lib/args"
import { ConfigError, type DevConfig, type LoadedConfig } from "../lib/config"
import {
  closureOf,
  defaultDevSelection,
  DEV_HOSTED_ENV,
  devCompanions,
  devLaunchPlan,
  devTargetNames,
  inOrder,
  resolveDevSelection,
} from "../lib/dev"
import { prepareDevDatabase } from "../lib/database/prepare"
import { expandEnvTemplate } from "../lib/env-template"
import { menuModelOf, runDevMenu } from "../lib/dev-menu"
import { runCommand, runInheritedAsync } from "../lib/process"
import { type Command, type CommandContext, loadProjectConfig } from "./context"

const SELECTION_FILE = join(".turbo", "dev-selection.json")

function devConfigOf(loaded: LoadedConfig): DevConfig {
  if (!loaded.config.dev) {
    throw new ConfigError(`${loaded.configPath} n'a pas de bloc « dev ».`, [
      "Ajoute dev.targets (et, si besoin, presets, defaultPreset, bootstrap) : voir docs/rc-config.md.",
    ])
  }

  return loaded.config.dev
}

function savedSelection(root: string, dev: DevConfig): string[] {
  try {
    const saved = JSON.parse(
      readFileSync(join(root, SELECTION_FILE), "utf8")
    ) as { targets?: unknown }
    const names = Array.isArray(saved.targets)
      ? saved.targets.filter((name): name is string => typeof name === "string")
      : []
    const known = inOrder(devTargetNames(dev), names)

    return known.length > 0 ? known : defaultDevSelection(dev)
  } catch {
    return defaultDevSelection(dev)
  }
}

function saveSelection(root: string, targets: readonly string[]): void {
  const file = join(root, SELECTION_FILE)

  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify({ targets }, null, 2)}\n`)
}

function unknownTokenError(unknown: readonly string[], dev: DevConfig): Error {
  const presets = Object.keys(dev.presets ?? {})

  return new Error(
    [
      `Cible ou préréglage inconnu : ${unknown.join(", ")}.`,
      `Cibles : ${devTargetNames(dev).join(", ")}`,
      ...(presets.length > 0 ? [`Préréglages : ${presets.join(", ")}`] : []),
    ].join("\n")
  )
}

async function chooseTargets(
  context: CommandContext,
  loaded: LoadedConfig
): Promise<string[] | undefined> {
  const dev = devConfigOf(loaded)
  const tokens = context.args.positionals

  if (tokens.length > 0) {
    const { targets, unknown } = resolveDevSelection(dev, tokens)

    if (unknown.length > 0) {
      throw unknownTokenError(unknown, dev)
    }

    return targets
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return defaultDevSelection(dev)
  }

  const picked = await runDevMenu({
    model: menuModelOf(`${loaded.config.project} · dev`, dev),
    initialSelected: savedSelection(context.root, dev),
  })

  if (picked && picked.length > 0) {
    saveSelection(context.root, picked)
  }

  return picked
}

function describeStart(
  loaded: LoadedConfig,
  closure: readonly string[]
): string[] {
  const dev = devConfigOf(loaded)
  const width = Math.max(
    ...closure.map((name) => (dev.targets[name]?.label ?? name).length)
  )

  return closure.map((name) => {
    const target = dev.targets[name]
    const label = (target?.label ?? name).padEnd(width)
    const host = target?.host && closure.includes(target.host)
    const where = host
      ? `dans ${dev.targets[target.host ?? ""]?.label ?? target.host}`
      : expandEnvTemplate(target?.url ?? "")

    return `  → ${label}  ${where}`.trimEnd()
  })
}

async function startTargets(
  context: CommandContext,
  loaded: LoadedConfig,
  selected: readonly string[]
): Promise<number> {
  const dev = devConfigOf(loaded)

  if (loaded.config.database && !booleanFlag(context.args, "no-db")) {
    prepareDevDatabase(loaded, runCommand)
  }

  if (!booleanFlag(context.args, "no-bootstrap") && dev.bootstrap?.length) {
    const exitCode = await runInheritedAsync(dev.bootstrap, {
      cwd: context.root,
    })

    if (exitCode !== 0) {
      return exitCode
    }
  }

  const binDir = join(context.root, "node_modules", ".bin")
  const turbo = Bun.which("turbo", { PATH: binDir })

  if (!turbo) {
    throw new Error(
      `turbo introuvable dans ${binDir} : lance « bun install » à la racine.`
    )
  }

  const closure = closureOf(devTargetNames(dev), devCompanions(dev), selected)
  const plan = devLaunchPlan(dev, closure)
  const filters = plan.launched.map(
    (name) => `--filter=./${dev.targets[name]?.path ?? name}`
  )

  console.log(
    `Démarrage de ${closure.length} service${closure.length > 1 ? "s" : ""} :`
  )
  console.log(describeStart(loaded, closure).join("\n"))

  return runInheritedAsync([turbo, "run", "dev", ...filters], {
    cwd: context.root,
    env: { [DEV_HOSTED_ENV]: plan.hosted.join(",") },
  })
}

export const dev: Command = {
  usage: "rc dev [service|préréglage ...] [--no-db] [--no-bootstrap]",
  summary:
    "démarre les services de dev : menu, ou services et préréglages nommés",
  details: [
    "Sans argument, dans un terminal, un menu propose les services : flèches pour naviguer, espace pour cocher, a pour tout cocher, chiffres pour les préréglages, entrée pour lancer, q pour quitter. Le dernier choix est présélectionné.",
    "Hors terminal, lance le préréglage defaultPreset (sinon tous les services).",
    "Un service lance aussi ses companions. dev.bootstrap tourne avant les services, sauf avec --no-bootstrap.",
    "Avec une clé database, rc dev prépare d'abord la base de dev (rc db:env puis rc db:migrate), sauf avec --no-db ; un échec est signalé sans bloquer les services.",
  ].join("\n"),
  async run(context) {
    const loaded = loadProjectConfig(context)
    const selected = await chooseTargets(context, loaded)

    if (!selected || selected.length === 0) {
      console.log("Rien à démarrer.")

      return 0
    }

    return startTargets(context, loaded, selected)
  },
}
