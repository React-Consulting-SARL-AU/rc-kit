import { readFileSync } from "node:fs"
import { join } from "node:path"

import { KIT_PACKAGE } from "./kit-package"
import { KIT_ROOT } from "./paths"

export const KIT_VERSION = (
  JSON.parse(readFileSync(join(KIT_ROOT, "package.json"), "utf8")) as {
    version: string
  }
).version

export function kitVersionError(
  range: string | undefined,
  version = KIT_VERSION
): string | undefined {
  if (!range || Bun.semver.satisfies(version, range)) {
    return undefined
  }

  return `rc.config.json demande ${KIT_PACKAGE} ${range}, la version installée est ${version} : lance « bun add -d ${KIT_PACKAGE}@latest » (ou une version qui satisfait ${range}).`
}
