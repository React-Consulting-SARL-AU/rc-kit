import { type Fetcher, requestJson } from "./http"

const CLOUDFLARE_API = "https://api.cloudflare.com/client/v4"
const AUTHENTICATION_CODES = [9109, 10000, 10001]
const SECTIONS = {
  production: "production_settings",
  branches: "previews_base_config",
} as const

interface Envelope<T> {
  success?: boolean
  result?: T
  errors?: { code?: number; message?: string }[]
}

type Section = (typeof SECTIONS)[BuildScope]

type BuildSettings = Partial<
  Record<
    Section,
    { environment_variables?: Record<string, unknown> | null } | null
  >
>

interface Script {
  id?: string
  tag?: string
}

export type BuildScope = keyof typeof SECTIONS

export interface BuildVariable {
  value: string
  is_secret: boolean
}

export type BuildVariables = Record<string, BuildVariable>

export interface WorkerBuilds {
  write: (
    worker: string,
    variables: BuildVariables,
    scopes: readonly BuildScope[]
  ) => Promise<string[]>
}

function keysOf(settings: BuildSettings, scope: BuildScope): string[] {
  return Object.keys(settings[SECTIONS[scope]]?.environment_variables ?? {})
}

export function workerBuilds(account: {
  accountId: string
  token: string
  fetcher?: Fetcher
}): WorkerBuilds {
  const fetcher = account.fetcher ?? fetch
  let tags: Promise<Map<string, string>> | undefined

  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const { status, body } = await requestJson<Envelope<T>>(
      fetcher,
      `${CLOUDFLARE_API}/accounts/${account.accountId}${path}`,
      {
        ...init,
        headers: {
          authorization: `Bearer ${account.token}`,
          "content-type": "application/json",
        },
      }
    )

    if (body?.success && body.result !== undefined) {
      return body.result
    }

    const errors = body?.errors ?? []

    if (
      status === 401 ||
      status === 403 ||
      errors.some((error) => AUTHENTICATION_CODES.includes(error.code ?? 0))
    ) {
      throw new Error(
        "jeton Cloudflare refusé : il faut un jeton utilisateur avec Workers Builds Configuration : Edit et Workers Scripts : Read"
      )
    }

    throw new Error(
      errors.map((error) => error.message).join(" ; ") ||
        `Cloudflare a répondu HTTP ${status}`
    )
  }

  async function listTags(): Promise<Map<string, string>> {
    const scripts = await call<Script[]>("/workers/scripts")

    return new Map(
      scripts.flatMap(({ id, tag }) =>
        id && tag ? [[id, tag] as [string, string]] : []
      )
    )
  }

  async function buildsPath(worker: string): Promise<string> {
    tags ??= listTags()

    const tag = (await tags).get(worker)

    if (!tag) {
      throw new Error(`Worker introuvable sur le compte ${account.accountId}`)
    }

    return `/builds/workers/${tag}`
  }

  return {
    async write(worker, variables, scopes) {
      const path = await buildsPath(worker)
      const before = await call<BuildSettings>(path)

      if (!before.production_settings) {
        throw new Error("Worker non connecté à Workers Builds")
      }

      const written = scopes.filter((scope) => before[SECTIONS[scope]])

      await call(path, {
        method: "PATCH",
        body: JSON.stringify(
          Object.fromEntries(
            written.map((scope) => [
              SECTIONS[scope],
              { environment_variables: variables },
            ])
          )
        ),
      })

      const after = await call<BuildSettings>(path)
      const missing = written.flatMap((scope) => {
        const present = new Set(keysOf(after, scope))

        return [...keysOf(before, scope), ...Object.keys(variables)].filter(
          (key) => !present.has(key)
        )
      })

      if (missing.length > 0) {
        throw new Error(
          `variables de build absentes après l'écriture : ${[...new Set(missing)].join(", ")}`
        )
      }

      return keysOf(after, "production")
    },
  }
}

export function workerBuildsByAccount(
  token: string,
  fetcher?: Fetcher
): (accountId: string) => WorkerBuilds {
  const clients = new Map<string, WorkerBuilds>()

  return (accountId) => {
    const client =
      clients.get(accountId) ?? workerBuilds({ accountId, token, fetcher })

    clients.set(accountId, client)

    return client
  }
}
