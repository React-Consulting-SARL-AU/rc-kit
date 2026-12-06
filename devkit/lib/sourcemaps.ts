import { readdirSync, rmSync } from "node:fs"
import { join } from "node:path"

import type { SentryConfig } from "./config"

export const DEFAULT_SENTRY_URL = "https://de.sentry.io/"

export type SourcemapsPlan =
  | { action: "upload"; project: string; release: string; url: string }
  | { action: "skip"; reason: string }
  | { action: "fail"; reason: string }

export interface SourcemapsPlanInput {
  sentry: SentryConfig | undefined
  app: string
  release: string | null
  env: Record<string, string | undefined>
}

export function isWorkersBuild(
  env: Record<string, string | undefined>
): boolean {
  return env.WORKERS_CI === "1"
}

export function planSourcemaps(input: SourcemapsPlanInput): SourcemapsPlan {
  const project = input.sentry?.projects[input.app]

  if (!(input.sentry && project)) {
    return {
      action: "fail",
      reason: `rc.config.json : sentry.projects.${input.app} absent (organisation et projet Sentry de l'app).`,
    }
  }

  if (!input.env.SENTRY_AUTH_TOKEN) {
    return isWorkersBuild(input.env)
      ? {
          action: "fail",
          reason:
            "SENTRY_AUTH_TOKEN absent de ce build Workers Builds : les erreurs de production arriveraient illisibles dans Sentry.",
        }
      : { action: "skip", reason: "SENTRY_AUTH_TOKEN absent, envoi sauté." }
  }

  if (!input.release) {
    return {
      action: "fail",
      reason:
        "release introuvable : ni WORKERS_CI_COMMIT_SHA ni commit git courant.",
    }
  }

  return {
    action: "upload",
    project,
    release: input.release,
    url: input.sentry.url ?? DEFAULT_SENTRY_URL,
  }
}

export function sentryCliCommands(
  plan: Extract<SourcemapsPlan, { action: "upload" }>,
  org: string,
  directories: string[]
): string[][] {
  return [
    ["sourcemaps", "inject", ...directories],
    [
      "sourcemaps",
      "upload",
      "--org",
      org,
      "--project",
      plan.project,
      "--release",
      plan.release,
      ...directories,
    ],
  ]
}

export function removeSourceMaps(directory: string): number {
  let removed = 0

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)

    if (entry.isDirectory()) {
      removed += removeSourceMaps(path)
    } else if (entry.name.endsWith(".map")) {
      rmSync(path)
      removed += 1
    }
  }

  return removed
}
