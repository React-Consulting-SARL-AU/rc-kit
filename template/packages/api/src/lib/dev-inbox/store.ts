import {
  DEV_INBOX_KEY_PREFIX,
  type DevInboxMessage,
  type DevInboxSummary,
  type OutgoingEmail,
} from "../dev-tools-contract"

export interface DevInboxStore {
  clear: () => Promise<void>
  list: () => Promise<DevInboxSummary[]>
  markRead: (id: string) => Promise<void>
  read: (id: string) => Promise<DevInboxMessage | null>
  record: (message: OutgoingEmail) => Promise<DevInboxSummary>
}

/** The slice of an R2 bucket the inbox uses, so this file needs no Workers types; an `R2Bucket` fits it. */
export interface DevInboxBucket {
  delete(keys: string | string[]): Promise<void>
  get(key: string): Promise<{ text(): Promise<string> } | null>
  list(options: {
    cursor?: string
    include?: ("customMetadata" | "httpMetadata")[]
    prefix: string
  }): Promise<{
    cursor?: string
    objects: { customMetadata?: Record<string, string>; key: string }[]
    truncated: boolean
  }>
  put(
    key: string,
    value: string,
    options?: {
      customMetadata?: Record<string, string>
      httpMetadata?: { contentType?: string }
    }
  ): Promise<unknown>
}

const MAX_MESSAGES = 100

function summaryOf(message: DevInboxMessage): DevInboxSummary {
  const { id, readAt, receivedAt, subject, to } = message

  return { id, readAt, receivedAt, subject, to }
}

function newestFirst(a: DevInboxSummary, b: DevInboxSummary): number {
  return b.receivedAt.localeCompare(a.receivedAt)
}

function toMessage(email: OutgoingEmail): DevInboxMessage {
  return {
    html: email.html ?? null,
    id: crypto.randomUUID(),
    readAt: null,
    receivedAt: new Date().toISOString(),
    subject: email.subject,
    text: email.text,
    to: email.to,
  }
}

function isSummary(value: unknown): value is DevInboxSummary {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as DevInboxSummary).id === "string" &&
    typeof (value as DevInboxSummary).receivedAt === "string"
  )
}

function parseSummary(raw: string | undefined): DevInboxSummary | null {
  if (!raw) {
    return null
  }

  try {
    const parsed: unknown = JSON.parse(raw)

    return isSummary(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** Local R2 (miniflare) survives dev-server restarts; the `dev-inbox/` prefix never exists outside a dev machine. */
export function createR2DevInbox(bucket: DevInboxBucket): DevInboxStore {
  const keyOf = (id: string) => `${DEV_INBOX_KEY_PREFIX}${id}.json`

  const write = (message: DevInboxMessage) =>
    bucket.put(keyOf(message.id), JSON.stringify(message), {
      customMetadata: { summary: JSON.stringify(summaryOf(message)) },
      httpMetadata: { contentType: "application/json" },
    })

  const list = async (): Promise<DevInboxSummary[]> => {
    const summaries: DevInboxSummary[] = []
    let cursor: string | undefined

    do {
      const page = await bucket.list({
        cursor,
        include: ["customMetadata"],
        prefix: DEV_INBOX_KEY_PREFIX,
      })

      for (const object of page.objects) {
        const summary = parseSummary(object.customMetadata?.summary)

        if (summary) {
          summaries.push(summary)
        }
      }

      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)

    return summaries.toSorted(newestFirst)
  }

  const read = async (id: string): Promise<DevInboxMessage | null> => {
    const object = await bucket.get(keyOf(id))

    return object ? (JSON.parse(await object.text()) as DevInboxMessage) : null
  }

  const remove = async (summaries: DevInboxSummary[]) => {
    if (summaries.length > 0) {
      await bucket.delete(summaries.map((summary) => keyOf(summary.id)))
    }
  }

  return {
    clear: async () => remove(await list()),
    list,
    markRead: async (id) => {
      const message = await read(id)

      if (message && !message.readAt) {
        await write({ ...message, readAt: new Date().toISOString() })
      }
    },
    read,
    record: async (email) => {
      const message = toMessage(email)

      await write(message)
      await remove((await list()).slice(MAX_MESSAGES))

      return summaryOf(message)
    },
  }
}

/** For `bun test` and scripts run outside workerd. */
export function createMemoryDevInbox(): DevInboxStore {
  const messages = new Map<string, DevInboxMessage>()

  const list = async () =>
    [...messages.values()].map(summaryOf).toSorted(newestFirst)

  return {
    clear: async () => messages.clear(),
    list,
    markRead: async (id) => {
      const message = messages.get(id)

      if (message && !message.readAt) {
        messages.set(id, { ...message, readAt: new Date().toISOString() })
      }
    },
    read: async (id) => messages.get(id) ?? null,
    record: async (email) => {
      const message = toMessage(email)

      messages.set(message.id, message)

      for (const stale of (await list()).slice(MAX_MESSAGES)) {
        messages.delete(stale.id)
      }

      return summaryOf(message)
    },
  }
}
