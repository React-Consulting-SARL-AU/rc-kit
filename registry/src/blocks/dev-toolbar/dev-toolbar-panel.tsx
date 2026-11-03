import { Inbox, Settings2 } from "lucide-react"
import type { ReactNode } from "react"
import { DevToolbarEnvironmentPanel } from "@/components/dev-toolbar/dev-toolbar-environment-panel"
import { DevToolbarInboxPanel } from "@/components/dev-toolbar/dev-toolbar-inbox-panel"
import type { DevToolbarExtension } from "@/components/dev-toolbar/dev-toolbar-types"
import type { DevInbox } from "@/hooks/use-dev-inbox"
import type { DevEnvironmentEntry } from "@/lib/dev-tools-contract"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface DevToolbarPanelProps {
  environmentActions?: ReactNode
  environmentEntries?: readonly DevEnvironmentEntry[]
  extensions: readonly DevToolbarExtension[]
  inbox: DevInbox
  onSelectMessage: (id: string | null) => void
  onTabChange: (tab: string) => void
  selectedMessageId: string | null
  tab: string
}

export function DevToolbarPanel({
  environmentActions,
  environmentEntries,
  extensions,
  inbox,
  onSelectMessage,
  onTabChange,
  selectedMessageId,
  tab,
}: DevToolbarPanelProps) {
  const labels = useUiLabels().devToolbar
  const tabs: DevToolbarExtension[] = [
    {
      count: inbox.unreadCount,
      icon: Inbox,
      id: "inbox",
      label: labels.inbox,
      panel: (
        <DevToolbarInboxPanel
          inbox={inbox}
          onSelectMessage={onSelectMessage}
          selectedMessageId={selectedMessageId}
        />
      ),
    },
    ...extensions,
    {
      icon: Settings2,
      id: "environment",
      label: labels.environment,
      panel: (
        <DevToolbarEnvironmentPanel
          actions={environmentActions}
          entries={environmentEntries}
        />
      ),
    },
  ]
  const active = tabs.find((entry) => entry.id === tab) ?? tabs[0]

  return (
    <section
      aria-label={labels.title}
      className="reveal pointer-events-auto flex h-[70dvh] max-h-176 w-full flex-col overflow-hidden rounded-lg border border-night-line bg-night text-chalk shadow-2xl"
    >
      <div className="flex border-b border-night-line" role="tablist">
        {tabs.map((entry) => {
          const selected = entry.id === active?.id

          return (
            <button
              aria-selected={selected}
              className={cn(
                "relative flex min-h-11 flex-1 items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-chalk-2 transition-colors hover:text-chalk focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chalk",
                selected &&
                  "text-chalk after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent"
              )}
              key={entry.id}
              onClick={() => onTabChange(entry.id)}
              role="tab"
              type="button"
            >
              <entry.icon aria-hidden="true" className="size-4" />
              <span className="max-sm:sr-only">{entry.label}</span>
              {entry.count ? (
                <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1 text-xs leading-5 tracking-normal text-accent-ink">
                  {entry.count}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      <div className="min-h-0 flex-1" role="tabpanel">
        {active?.panel}
      </div>
    </section>
  )
}
