import { readFileSync } from "node:fs"
import { join } from "node:path"

import { KIT_ROOT } from "./paths"

export const KIT_VERSION = (
  JSON.parse(readFileSync(join(KIT_ROOT, "package.json"), "utf8")) as {
    version: string
  }
).version

export function kitVersionError(
  range: string | undefined,
  version = KIT_VERSION,
  kitRoot = KIT_ROOT
): string | undefined {
  if (!range || Bun.semver.satisfies(version, range)) {
    return undefined
  }

  return `rc.config.json demande rc-kit ${range}, le clone ${kitRoot} est en ${version} : lance « git pull » dans ce dossier.`
}
