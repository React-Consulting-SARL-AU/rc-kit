import {
  DEV_API_PREFIX,
  DEV_ROUTES,
  type DevEnvironment,
  type DevInboxMessage,
  type DevInboxSummary,
  type DevOk,
} from "@/lib/dev-tools-contract"

export class DevToolsRequestError extends Error {
  readonly status: number

  constructor(path: string, status: number) {
    super(`${path} → ${status}`)
    this.name = "DevToolsRequestError"
    this.status = status
  }
}

export function createDevToolsClient(base: string = DEV_API_PREFIX) {
  const request = async <T>(path: string, method = "GET"): Promise<T> => {
    const response = await fetch(`${base}${path}`, {
      credentials: "include",
      headers: { accept: "application/json" },
      method,
    })

    if (!response.ok) {
      throw new DevToolsRequestError(path, response.status)
    }

    return (await response.json()) as T
  }

  return {
    base,
    clearInbox: () => request<DevOk>(DEV_ROUTES.inbox, "DELETE"),
    environment: () => request<DevEnvironment>(DEV_ROUTES.environment),
    inbox: () => request<DevInboxSummary[]>(DEV_ROUTES.inbox),
    inboxMessage: (id: string) =>
      request<DevInboxMessage>(DEV_ROUTES.inboxMessage(id)),
    inboxMessageHtmlUrl: (id: string) =>
      `${base}${DEV_ROUTES.inboxMessageHtml(id)}`,
    markRead: (id: string) =>
      request<DevOk>(DEV_ROUTES.inboxMessageRead(id), "POST"),
    queryKeys: {
      environment: ["dev-tools", base, "environment"] as const,
      inbox: ["dev-tools", base, "inbox"] as const,
      inboxMessage: (id: string) => ["dev-tools", base, "inbox", id] as const,
    },
  }
}

export type DevToolsClient = ReturnType<typeof createDevToolsClient>
