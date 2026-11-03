import { CloudOff } from "lucide-react"
import { RetryButton } from "@/components/ui/retry-button"
import { useStaleQueries } from "@/hooks/use-stale-queries"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

/** One notice for the whole page when refreshes fail but the last data loaded is still on screen. */
export function StaleNotice({ className }: { className?: string }) {
  const labels = useUiLabels()
  const { stale, retry, retrying } = useStaleQueries()

  if (!stale) {
    return null
  }

  return (
    <div
      className={cn(
        "reveal flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border-l-4 border-warn bg-warn-soft py-1.5 pr-1.5 pl-4 text-sm",
        className
      )}
      role="status"
    >
      <CloudOff aria-hidden="true" className="size-4 shrink-0 text-warn" />
      <p className="min-w-0 flex-1 py-1 leading-snug text-ink-2">
        {labels.stale}
      </p>
      <RetryButton onRetry={retry} retrying={retrying} variant="ghost" />
    </div>
  )
}
