export const DEV_API_PREFIX = "/api/dev"

export const DEV_INBOX_KEY_PREFIX = "dev-inbox/"

export const DEV_ROUTES = {
  environment: "/environment",
  inbox: "/inbox",
  inboxMessage: (id: string) => `/inbox/${encodeURIComponent(id)}`,
  inboxMessageHtml: (id: string) => `/inbox/${encodeURIComponent(id)}/html`,
  inboxMessageRead: (id: string) => `/inbox/${encodeURIComponent(id)}/read`,
} as const

export interface DevInboxSummary {
  id: string
  readAt: string | null
  receivedAt: string
  subject: string
  to: string
}

export interface DevInboxMessage extends DevInboxSummary {
  html: string | null
  text: string
}

export interface DevEnvironmentEntry {
  label: string
  value: string
}

export interface DevLink {
  href: string
  label: string
}

export interface DevEnvironment {
  /** The value of `ENVIRONMENT`: always "local" when the routes answer. */
  environment: string
  entries: DevEnvironmentEntry[]
  links: DevLink[]
}

export interface DevOk {
  ok: true
}

export interface OutgoingEmail {
  html?: string
  subject: string
  text: string
  to: string
}
