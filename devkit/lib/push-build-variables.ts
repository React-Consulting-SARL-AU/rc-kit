import type { BuildVariables, WorkerBuilds } from "./workers-builds"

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
