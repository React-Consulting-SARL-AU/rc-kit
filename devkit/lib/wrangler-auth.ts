import {
  type AccessResult,
  CLOUDFLARE_ACCESS_KEY,
  type CliAccess,
} from "./cli-access"

export const CLOUDFLARE_TOKEN_ENV = "CLOUDFLARE_API_TOKEN"
export const CLOUDFLARE_ACCOUNT_ENV = "CLOUDFLARE_ACCOUNT_ID"

type Env = Record<string, string | undefined>

export type WranglerAuth = (accountId?: string) => Record<string, string>

export function cloudflareApiToken(
  access: CliAccess,
  env: Env = process.env
): AccessResult {
  const local = env[CLOUDFLARE_TOKEN_ENV]?.trim()

  if (local) {
    return { ok: true, value: local }
  }

  return access(CLOUDFLARE_ACCESS_KEY)
}

/** Extra env for a wrangler child; empty when the environment already has a token or none can be read (wrangler then uses its own login). */
export function wranglerAuthEnv(
  access: CliAccess,
  accountId?: string,
  env: Env = process.env
): Record<string, string> {
  if (env[CLOUDFLARE_TOKEN_ENV]?.trim()) {
    return {}
  }

  const token = access(CLOUDFLARE_ACCESS_KEY)

  if (!token.ok) {
    return {}
  }

  const auth: Record<string, string> = { [CLOUDFLARE_TOKEN_ENV]: token.value }

  if (accountId && !env[CLOUDFLARE_ACCOUNT_ENV]?.trim()) {
    auth[CLOUDFLARE_ACCOUNT_ENV] = accountId
  }

  return auth
}

export function wranglerAuth(
  access: CliAccess,
  env: Env = process.env
): WranglerAuth {
  return (accountId) => wranglerAuthEnv(access, accountId, env)
}
