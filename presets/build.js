import { spawnSync } from "node:child_process"
import { createRequire } from "node:module"
import { join } from "node:path"

export function resolveBuildCommitSha(cwd = process.cwd(), env = process.env) {
  if (env.WORKERS_CI_COMMIT_SHA) {
    return env.WORKERS_CI_COMMIT_SHA
  }

  const result = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd,
    encoding: "utf8",
  })

  if (result.status !== 0) {
    return null
  }

  return result.stdout.trim() || null
}

// Workers Builds installs with --filter: wrangler lives in the app's node_modules.
function wranglerOf(appDir) {
  return createRequire(join(appDir, "package.json"))("wrangler")
}

// Workers Builds has no .env: public build-time values come from the vars of the Wrangler environment being built.
export function readDeployedPublicEnv(
  appDir,
  prefix,
  environment = process.env.CLOUDFLARE_ENV
) {
  const config = wranglerOf(appDir).unstable_readConfig(
    { config: join(appDir, "wrangler.jsonc"), env: environment },
    { hideWarnings: true }
  )

  return Object.fromEntries(
    Object.entries(config.vars ?? {}).filter(
      ([key, value]) =>
        key.startsWith(prefix) && typeof value === "string" && value !== ""
    )
  )
}

export function publicEnvDefines(env, target = "import.meta.env") {
  return Object.fromEntries(
    Object.entries(env).map(([key, value]) => [
      `${target}.${key}`,
      JSON.stringify(value),
    ])
  )
}
