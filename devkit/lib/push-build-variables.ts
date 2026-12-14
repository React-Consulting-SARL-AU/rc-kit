import { CLI_KEY_PREFIX } from "./secrets"
import type { BuildVariables, WorkerBuilds } from "./workers-builds"

export const CLOUDFLARE_TOKEN_ENV = "CLOUDFLARE_API_TOKEN"
export const CLOUDFLARE_TOKEN_KEY = `${CLI_KEY_PREFIX}CLOUDFLARE_TOKEN`

export interface BuildPush {
  worker: string
  accountId: string
  variables: BuildVariables
}

export interface BuildPushResult {
  worker: string
  unmanaged: string[]
  error: string | null
}

export function cloudflareToken(
  env: Record<string, string | undefined>,
  values: Record<string, string>
): string | undefined {
  return (
    env[CLOUDFLARE_TOKEN_ENV]?.trim() ||
    values[CLOUDFLARE_TOKEN_KEY]?.trim() ||
    undefined
  )
}

export async function pushBuildVariables(
  pushes: BuildPush[],
  buildsOf: (accountId: string) => WorkerBuilds
): Promise<BuildPushResult[]> {
  const results: BuildPushResult[] = []

  for (const { worker, accountId, variables } of pushes) {
    try {
      const keys = await buildsOf(accountId).write(worker, variables, [
        "production",
      ])

      results.push({
        worker,
        unmanaged: keys.filter((key) => !(key in variables)),
        error: null,
      })
    } catch (error) {
      results.push({
        worker,
        unmanaged: [],
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return results
}
