import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { useEffect, useMemo } from "react"
import { useDevToolsClient } from "@/components/dev-toolbar/dev-toolbar-context"
import { QueryView } from "@/components/ui/query-view"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip } from "@/components/ui/tooltip"
import { extractActionLinks } from "@/lib/dev-inbox-links"
import { useUiLabels } from "@/lib/ui-labels"

function MessagePending() {
  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-2 border-b border-night-line p-3">
        <Skeleton className="h-3.5 w-56 max-w-full" tone="dark" />
        <Skeleton className="h-3 w-40 max-w-full" tone="dark" />
      </div>
      <div className="flex flex-col gap-2 p-4">
        <Skeleton className="h-3 w-full" tone="dark" />
        <Skeleton className="h-3 w-11/12" tone="dark" />
        <Skeleton className="h-3 w-2/3" tone="dark" />
      </div>
    </div>
  )
}

export interface DevToolbarInboxMessageProps {
  id: string
  onClose: () => void
}

export function DevToolbarInboxMessage({
  id,
  onClose,
}: DevToolbarInboxMessageProps) {
  const { devToolbar: labels, locale } = useUiLabels()
  const client = useDevToolsClient()
  const queryClient = useQueryClient()
  const message = useQuery({
    queryFn: () => client.inboxMessage(id),
    queryKey: client.queryKeys.inboxMessage(id),
    retry: false,
    throwOnError: false,
  })
  const mail = message.data
  const actionLinks = useMemo(
    () => (mail ? extractActionLinks(mail.html, mail.text) : []),
    [mail]
  )
  const timeFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short",
      }),
    [locale]
  )

  useEffect(() => {
    if (mail && !mail.readAt) {
      void client
        .markRead(mail.id)
        .then(() =>
          queryClient.invalidateQueries({ queryKey: client.queryKeys.inbox })
        )
    }
  }, [mail, client, queryClient])

  return (
    <QueryView
      errorProps={{ tone: "dark" }}
      pending={<MessagePending />}
      query={message}
    >
      {(loaded) => (
        <article className="flex min-h-0 flex-col">
          <header className="flex items-start gap-2 border-b border-night-line p-3">
            <Tooltip label={labels.inboxBack}>
              <button
                className="grid size-9 shrink-0 place-items-center rounded-sm text-chalk-2 hover:text-chalk md:hidden"
                onClick={onClose}
                type="button"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
              </button>
            </Tooltip>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h3 className="truncate text-sm font-semibold">
                {loaded.subject}
              </h3>
              <p className="truncate text-xs text-chalk-2">
                {labels.inboxTo} {loaded.to} ·{" "}
                {timeFormat.format(new Date(loaded.receivedAt))}
              </p>
            </div>
          </header>
          {actionLinks.length > 0 ? (
            <div className="flex flex-wrap gap-2 border-b border-night-line p-3">
              {actionLinks.map((link) => (
                <a
                  className="inline-flex min-h-9 items-center gap-2 rounded-md bg-accent px-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-deep"
                  href={link.href}
                  key={link.href}
                >
                  <ExternalLink aria-hidden="true" className="size-4" />
                  {link.label}
                </a>
              ))}
            </div>
          ) : null}
          <iframe
            className="min-h-0 w-full flex-1 bg-surface"
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            src={client.inboxMessageHtmlUrl(loaded.id)}
            title={loaded.subject}
          />
        </article>
      )}
    </QueryView>
  )
}
