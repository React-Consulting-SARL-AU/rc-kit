import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Inbox, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useDevToolsClient } from "@/components/dev-toolbar/dev-toolbar-context"
import { DevToolbarInboxList } from "@/components/dev-toolbar/dev-toolbar-inbox-list"
import { DevToolbarInboxMessage } from "@/components/dev-toolbar/dev-toolbar-inbox-message"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip } from "@/components/ui/tooltip"
import type { DevInbox } from "@/hooks/use-dev-inbox"
import { cn } from "@/lib/utils"

const MESSAGE_PLACEHOLDERS = ["a", "b", "c", "d"]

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
  const client = useDevToolsClient()
  const queryClient = useQueryClient()
  const clear = useMutation({
    mutationFn: client.clearInbox,
    onError: () => toast.error("Impossible de vider la boîte."),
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

  if (inbox.query.isError) {
    return (
      <p className="p-6 text-center text-sm text-chalk-2">
        La boîte de dev ne répond pas ({client.base}/inbox) : vérifiez que
        ENVIRONMENT=local et que le plugin de dev est monté.
      </p>
    )
  }

  if (inbox.query.isPending) {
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

  if (inbox.messages.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <span className="grid size-12 place-items-center rounded-md border border-dashed border-night-line text-chalk-2">
          <Inbox aria-hidden="true" className="size-5" />
        </span>
        <p className="text-base font-semibold">Aucun e-mail</p>
        <p className="max-w-xs text-sm text-chalk-2">
          En local, rien ne part vraiment : chaque e-mail envoyé par l'API (lien
          de connexion, invitation…) arrive ici.
        </p>
      </div>
    )
  }

  const count = inbox.messages.length

  return (
    <div className="grid h-full min-h-0 md:grid-cols-[18rem_minmax(0,1fr)]">
      <section
        className={cn(
          "flex min-h-0 flex-col md:border-r md:border-night-line",
          visibleId && "hidden md:flex"
        )}
      >
        <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-night-line pr-1 pl-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-chalk-2">
            {count} e-mail{count > 1 ? "s" : ""}
          </span>
          <Tooltip label="Vider la boîte">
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
          messages={inbox.messages}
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
          Sélectionnez un e-mail.
        </p>
      )}
    </div>
  )
}
