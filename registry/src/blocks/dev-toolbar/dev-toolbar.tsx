import { type CSSProperties, type ReactNode, useMemo, useState } from "react"
import { DevToolsClientContext } from "@/components/dev-toolbar/dev-toolbar-context"
import { DevToolbarLauncher } from "@/components/dev-toolbar/dev-toolbar-launcher"
import { DevToolbarPanel } from "@/components/dev-toolbar/dev-toolbar-panel"
import type { DevToolbarExtension } from "@/components/dev-toolbar/dev-toolbar-types"
import { useDevInbox } from "@/hooks/use-dev-inbox"
import { useDevToolbarState } from "@/hooks/use-dev-toolbar-state"
import { createDevToolsClient } from "@/lib/dev-tools-client"
import {
  DEV_API_PREFIX,
  type DevEnvironmentEntry,
} from "@/lib/dev-tools-contract"
import { cn } from "@/lib/utils"

export interface DevToolbarProps {
  /** Where the `/api/dev/*` routes live; "/api/v1/dev" for a versioned API. */
  apiBase?: string
  /** Room kept under the toolbar below `lg`, such as a mobile tab bar: "4rem", "var(--spacing-tabbar)". */
  bottomOffset?: string
  className?: string
  /** Room kept under the toolbar from `lg` up, such as a sticky save bar. */
  desktopBottomOffset?: string
  /** Buttons under the environment table: send a sign-in link, run the crons. */
  environmentActions?: ReactNode
  /** Rows only the browser knows, such as the signed-in account. */
  environmentEntries?: readonly DevEnvironmentEntry[]
  extensions?: readonly DevToolbarExtension[]
  /** Sits left of the launcher: a "stop impersonating" button, a role badge. */
  launcherAddon?: ReactNode
}

/** The floating dev toolbox: the mailbox every local e-mail lands in, the environment, and project tabs. Local only. */
export function DevToolbar({
  apiBase = DEV_API_PREFIX,
  bottomOffset = "0px",
  className,
  desktopBottomOffset = "0px",
  environmentActions,
  environmentEntries,
  extensions = [],
  launcherAddon,
}: DevToolbarProps) {
  const client = useMemo(() => createDevToolsClient(apiBase), [apiBase])
  const { open, setOpen, setTab, tab } = useDevToolbarState()
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(
    null
  )
  const inbox = useDevInbox(client)
  const offsets = {
    "--rc-dev-toolbar-offset": bottomOffset,
    "--rc-dev-toolbar-offset-lg": desktopBottomOffset,
  } as CSSProperties

  return (
    <DevToolsClientContext.Provider value={client}>
      <div
        className={cn(
          "pointer-events-none fixed inset-x-3 bottom-[calc(var(--rc-dev-toolbar-offset)+env(safe-area-inset-bottom)+0.75rem)] z-30 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:w-[min(56rem,calc(100vw-2rem))] lg:bottom-[calc(var(--rc-dev-toolbar-offset-lg)+1rem)]",
          className
        )}
        data-dev-toolbar=""
        style={offsets}
      >
        {open ? (
          <DevToolbarPanel
            environmentActions={environmentActions}
            environmentEntries={environmentEntries}
            extensions={extensions}
            inbox={inbox}
            onSelectMessage={setSelectedMessageId}
            onTabChange={setTab}
            selectedMessageId={selectedMessageId}
            tab={tab}
          />
        ) : null}
        <DevToolbarLauncher
          addon={launcherAddon}
          onOpenChange={setOpen}
          open={open}
          unreadCount={inbox.unreadCount}
        />
      </div>
    </DevToolsClientContext.Provider>
  )
}
