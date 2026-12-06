export declare function resolveBuildCommitSha(
  cwd?: string,
  env?: Record<string, string | undefined>
): string | null

export declare function readDeployedPublicEnv(
  appDir: string,
  prefix: string,
  environment?: string
): Record<string, string>

export declare function publicEnvDefines(
  env: Record<string, string>,
  target?: string
): Record<string, string>
