export type TEnvGet = (key: string) => string | undefined

export class MigrationGuardError extends Error {}

export const LOCAL_TARGET = "local"

export const ALLOW_FLAG = "ALLOW_MIGRATE_ON"

// Each deployment is a Wrangler environment of apps/admin, with its own D1.
const ENVIRONMENT_RE = /^[a-z][a-z0-9-]*$/

export function targetOf(value: string | undefined): string {
  const target = value ?? LOCAL_TARGET

  if (!ENVIRONMENT_RE.test(target)) {
    throw new MigrationGuardError(
      `"${target}" is not a database: "local" or a Wrangler environment of apps/admin.`
    )
  }

  return target
}

/** A remote database is only touched with its name repeated on the command line, never from a file. */
export function assertMigrationAllowed(target: string, get: TEnvGet): void {
  if (target !== LOCAL_TARGET && get(ALLOW_FLAG) !== target) {
    throw new MigrationGuardError(
      [
        `Refused: "${target}" is only touched with ${ALLOW_FLAG}=${target} on the command line.`,
        `  → ${ALLOW_FLAG}=${target} bun run db:migrate ${target}`,
      ].join("\n")
    )
  }
}

export function wranglerTarget(target: string): string[] {
  if (target === LOCAL_TARGET) {
    return ["--local"]
  }

  return ["--env", target, "--remote"]
}

/** Seeding and resetting are for this machine only, whatever flag is set. */
export function assertLocalOnly(target: string, command: string): void {
  if (target !== LOCAL_TARGET) {
    throw new MigrationGuardError(
      `Refused: ${command} only runs on "${LOCAL_TARGET}". A deployment is never seeded nor reset; restore it with D1 Time Travel instead.`
    )
  }
}
