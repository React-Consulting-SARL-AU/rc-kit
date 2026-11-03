import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import type { DevToolsClient } from "@/lib/dev-tools-client"

const POLL_MS = 2500

export function useDevInbox(client: DevToolsClient) {
  const query = useQuery({
    queryFn: client.inbox,
    queryKey: client.queryKeys.inbox,
    refetchInterval: POLL_MS,
    retry: false,
    throwOnError: false,
  })

  const messages = useMemo(() => query.data ?? [], [query.data])
  const unreadCount = useMemo(
    () => messages.filter((message) => !message.readAt).length,
    [messages]
  )

  return { messages, query, unreadCount }
}

export type DevInbox = ReturnType<typeof useDevInbox>
