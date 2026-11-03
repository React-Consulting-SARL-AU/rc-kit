import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

export function LoadingState({
  label,
  className,
  announce = true,
}: {
  /** Off inside a region that already announces the wait, such as `Pending`. */
  announce?: boolean
  className?: string
  label: string
}) {
  return (
    <div
      aria-hidden={announce ? undefined : true}
      aria-live={announce ? "polite" : undefined}
      className={cn(
        "flex items-center gap-2.5 text-sm font-medium text-ink-3",
        className
      )}
      role={announce ? "status" : undefined}
    >
      <Spinner className="text-accent" />
      {label}
    </div>
  )
}
