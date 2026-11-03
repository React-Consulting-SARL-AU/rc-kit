import { useMemo } from "react"
import type { DevInboxSummary } from "@/lib/dev-tools-contract"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface DevToolbarInboxListProps {
  messages: DevInboxSummary[]
  onSelectMessage: (id: string) => void
  selectedMessageId: string | null
}

export function DevToolbarInboxList({
  messages,
  onSelectMessage,
  selectedMessageId,
}: DevToolbarInboxListProps) {
  const { locale } = useUiLabels()
  const timeFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }),
    [locale]
  )

  return (
    <ul className="min-h-0 flex-1 overflow-y-auto">
      {messages.map((message) => (
        <li key={message.id}>
          <button
            className={cn(
              "flex w-full flex-col gap-1 border-b border-night-line px-4 py-3 text-left transition-colors hover:bg-night-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalk",
              message.id === selectedMessageId && "bg-night-2"
            )}
            onClick={() => onSelectMessage(message.id)}
            type="button"
          >
            <span className="flex w-full items-center gap-2">
              {message.readAt ? null : (
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full bg-accent"
                />
              )}
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {message.subject}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-chalk-2">
                {timeFormat.format(new Date(message.receivedAt))}
              </span>
            </span>
            <span className="w-full truncate text-xs text-chalk-2">
              {message.to}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
