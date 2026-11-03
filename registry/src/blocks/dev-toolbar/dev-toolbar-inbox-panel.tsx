import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Inbox, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useDevToolsClient } from "@/components/dev-toolbar/dev-toolbar-context"
import { DevToolbarInboxList } from "@/components/dev-toolbar/dev-toolbar-inbox-list"
import { DevToolbarInboxMessage } from "@/components/dev-toolbar/dev-toolbar-inbox-message"
import { QueryView } from "@/components/ui/query-view"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip } from "@/components/ui/tooltip"
import type { DevInbox } from "@/hooks/use-dev-inbox"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

const MESSAGE_PLACEHOLDERS = ["a", "b", "c", "d"]

function InboxPending() {
  return (
    <div className="flex flex-col md:w-72 md:border-r md:border-night-line">
      {MESSAGE_PLACEHOLDERS.map((key) => (
        <div
          className="flex flex-col gap-2 border-b border-night-line px-4 py-3"
          key={key}
        >
          <Skeleton className="h-3.5 w-44 max-w-full" tone="dark" />
          <Skeleton className="h-3 w-28" tone="dark" />
        </div>
      ))}
    </div>
  )
}

export interface DevToolbarInboxPanelProps {
  inbox: DevInbox
  onSelectMessage: (id: string | null) => void
  selectedMessageId: string | null
}

export function DevToolbarInboxPanel({
  inbox,
  onSelectMessage,
  selectedMessageId,
}: DevToolbarInboxPanelProps) {
  const labels = useUiLabels().devToolbar
  const client = useDevToolsClient()
  const queryClient = useQueryClient()
  const clear = useMutation({
    mutationFn: client.clearInbox,
    onError: () => toast.error(labels.inboxClearFailed),
    onSuccess: async () => {
      onSelectMessage(null)
      await queryClient.invalidateQueries({ queryKey: client.queryKeys.inbox })
    },
  })
  const visibleId = inbox.messages.some(
    (message) => message.id === selectedMessageId
  )
    ? selectedMessageId
    : null

  return (
    <QueryView
      className="h-full"
      empty={
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <span className="grid size-12 place-items-center rounded-md border border-dashed border-night-line text-chalk-2">
            <Inbox aria-hidden="true" className="size-5" />
          </span>
          <p className="text-base font-semibold">{labels.inboxEmptyTitle}</p>
          <p className="max-w-xs text-sm text-chalk-2">
            {labels.inboxEmptyBody}
          </p>
        </div>
      }
      errorProps={{
        message: labels.unavailable(`${client.base}/inbox`),
        tone: "dark",
      }}
      pending={<InboxPending />}
      query={inbox.query}
    >
      {(messages) => (
        <div className="grid h-full min-h-0 md:grid-cols-[18rem_minmax(0,1fr)]">
          <section
            className={cn(
              "flex min-h-0 flex-col md:border-r md:border-night-line",
              visibleId && "hidden md:flex"
            )}
          >
            <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-night-line pr-1 pl-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-chalk-2">
                {labels.inboxCount(messages.length)}
              </span>
              <Tooltip label={labels.inboxClear}>
                <button
                  className="grid size-9 place-items-center rounded-sm text-chalk-2 transition-colors hover:text-danger focus-visible:outline-2 focus-visible:outline-chalk"
                  disabled={clear.isPending}
                  onClick={() => clear.mutate()}
                  type="button"
                >
                  {clear.isPending ? (
                    <Spinner />
                  ) : (
                    <Trash2 aria-hidden="true" className="size-4" />
                  )}
                </button>
              </Tooltip>
            </header>
            <DevToolbarInboxList
              messages={messages}
              onSelectMessage={onSelectMessage}
              selectedMessageId={visibleId}
            />
          </section>
          {visibleId ? (
            <DevToolbarInboxMessage
              id={visibleId}
              key={visibleId}
              onClose={() => onSelectMessage(null)}
            />
          ) : (
            <p className="hidden items-center justify-center p-6 text-sm text-chalk-2 md:flex">
              {labels.inboxSelect}
            </p>
          )}
        </div>
      )}
    </QueryView>
  )
}
