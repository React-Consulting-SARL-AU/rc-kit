import { booleanFlag } from "../lib/args"
import { formatDoctor, runDoctor } from "../lib/doctor"
import { KIT_VERSION } from "../lib/kit-version"
import { KIT_ROOT } from "../lib/paths"
import { runCommand } from "../lib/process"
import type { Command } from "./context"

export const doctor: Command = {
  usage: "rc doctor [--fetch]",
  summary:
    "vérifie le poste : Bun, clone _rc-kit voisin, lien @rc/kit, version, règles, .gitattributes, CLI Infisical",
  details:
    "À lancer après avoir cloné un projet sur une nouvelle machine (macOS, Linux, Windows). --fetch interroge GitHub avant de dire si rc-kit est à jour. Sort en 1 si un point bloque.",
  run(context) {
    const checks = runDoctor({
      root: context.root,
      kitRoot: KIT_ROOT,
      kitVersion: KIT_VERSION,
      bunVersion: Bun.version,
      runner: runCommand,
      which: (command) => Bun.which(command),
      fetch: booleanFlag(context.args, "fetch"),
    })

    process.stdout.write(formatDoctor(checks))

    return checks.some((check) => check.status === "fail") ? 1 : 0
  },
}
