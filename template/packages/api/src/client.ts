import { treaty } from "@elysiajs/eden"
import type { Api } from "./server"

export type { Api } from "./server"

export function createApiClient(baseUrl: string, fetcher?: typeof fetch) {
  return treaty<Api>(baseUrl, {
    fetch: { credentials: "include" },
    ...(fetcher ? { fetcher } : {}),
  })
}

export type TApiClient = ReturnType<typeof createApiClient>
