import path from "node:path"
import { unstable_readConfig } from "wrangler"

// Workers Builds has no `.env`: public build-time values come from the vars of the Wrangler environment being built.
export function readDeployedPublicEnv(
  appDir: string,
  prefix: string,
  environment = process.env.CLOUDFLARE_ENV
): Record<string, string> {
  const config = unstable_readConfig(
    { config: path.join(appDir, "wrangler.jsonc"), env: environment },
    { hideWarnings: true }
  )

  const entries = Object.entries(config.vars).filter(
    (entry): entry is [string, string] =>
      entry[0].startsWith(prefix) &&
      typeof entry[1] === "string" &&
      entry[1] !== ""
  )

  return Object.fromEntries(entries)
}
