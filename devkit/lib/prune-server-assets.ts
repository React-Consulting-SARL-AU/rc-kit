import { existsSync } from "node:fs"
import { readdir, rm } from "node:fs/promises"
import path from "node:path"

const DUPLICATED_SERVER_ASSET_EXTENSIONS = new Set([".woff2"])

export interface PruneOptions {
  cwd: string
  keepDevVars?: boolean
}

export interface PruneResult {
  devVarsRemoved: boolean
  assetsRemoved: number
}

async function removeServerDevVars(options: PruneOptions): Promise<boolean> {
  const file = path.join(options.cwd, "dist", "server", ".dev.vars")

  if (options.keepDevVars || !existsSync(file)) {
    return false
  }

  await rm(file)

  return true
}

async function removeDuplicatedAssets(cwd: string): Promise<number> {
  const clientAssets = path.join(cwd, "dist", "client", "assets")
  const serverAssets = path.join(cwd, "dist", "server", "assets")

  if (!(existsSync(clientAssets) && existsSync(serverAssets))) {
    return 0
  }

  let removed = 0

  for (const file of await readdir(serverAssets)) {
    const isDuplicate =
      DUPLICATED_SERVER_ASSET_EXTENSIONS.has(path.extname(file)) &&
      existsSync(path.join(clientAssets, file))

    if (isDuplicate) {
      await rm(path.join(serverAssets, file))
      removed += 1
    }
  }

  return removed
}

export async function pruneWorkerServerAssets(
  options: PruneOptions
): Promise<PruneResult> {
  return {
    devVarsRemoved: await removeServerDevVars(options),
    assetsRemoved: await removeDuplicatedAssets(options.cwd),
  }
}
