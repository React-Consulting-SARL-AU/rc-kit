import { Wrench, X } from "lucide-react"
import type { ReactNode } from "react"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface DevToolbarLauncherProps {
  addon?: ReactNode
  onOpenChange: (open: boolean) => void
  open: boolean
  unreadCount: number
}

export function DevToolbarLauncher({
  addon,
  onOpenChange,
  open,
  unreadCount,
}: DevToolbarLauncherProps) {
  const labels = useUiLabels().devToolbar

  return (
    <div className="pointer-events-auto flex max-w-full items-center gap-2">
      {addon}
      <button
        aria-expanded={open}
        aria-label={open ? labels.close : labels.open}
        className={cn(
          "relative flex min-h-11 items-center gap-2 rounded-full bg-night px-4 text-sm font-semibold text-chalk shadow-lg transition-colors hover:bg-night-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          open && "bg-accent text-accent-ink hover:bg-accent-deep"
        )}
        onClick={() => onOpenChange(!open)}
        type="button"
      >
        {open ? (
          <X aria-hidden="true" className="size-4" />
        ) : (
          <Wrench aria-hidden="true" className="size-4" />
        )}
        {labels.launcher}
        {unreadCount > 0 && !open ? (
          <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs leading-5 text-accent-ink">
            {unreadCount}
          </span>
        ) : null}
      </button>
    </div>
  )
}
