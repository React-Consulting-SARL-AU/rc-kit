import { stringFlag } from "../lib/args"
import { REGISTRY_SERVER } from "../lib/paths"
import { runInheritedAsync } from "../lib/process"
import type { Command } from "./context"

export const registry: Command = {
  usage: "rc registry [--port <port>]",
  summary:
    "sert le registre de composants @rc du kit sur http://127.0.0.1:4873",
  details:
    "Sert registry/public/r du paquet installé (ou du clone lié par bun link : un composant modifié puis reconstruit par bun --cwd=registry run build se voit tout de suite). Port : --port ou RC_REGISTRY_PORT.",
  valueFlags: ["port"],
  run(context) {
    const port = stringFlag(context.args, "port")

    return runInheritedAsync([process.execPath, REGISTRY_SERVER], {
      env: port ? { RC_REGISTRY_PORT: port } : {},
    })
  },
}
