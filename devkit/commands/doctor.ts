import { formatDoctor, runDoctor } from "../lib/doctor"
import { KIT_VERSION } from "../lib/kit-version"
import { runCommand } from "../lib/process"
import type { Command } from "./context"

export const doctor: Command = {
  usage: "rc doctor",
  summary:
    "vérifie le poste : Bun, paquet du kit installé, version, règles, .gitattributes, CLI Infisical et Neon",
  details:
    "À lancer après avoir cloné un projet sur une nouvelle machine (macOS, Linux, Windows). Signale aussi un kit lié à un clone local par bun link. Sort en 1 si un point bloque.",
  run(context) {
    const checks = runDoctor({
      root: context.root,
      kitVersion: KIT_VERSION,
      bunVersion: Bun.version,
      runner: runCommand,
      which: (command) => Bun.which(command),
    })

    process.stdout.write(formatDoctor(checks))

    return checks.some((check) => check.status === "fail") ? 1 : 0
  },
}
