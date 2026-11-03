import { type LucideIcon, Sparkles } from "lucide-react"
import type { ReactNode } from "react"
import { Eyebrow } from "@/components/ui/eyebrow"
import { cn } from "@/lib/utils"

/** A ready-made answer one tap away: what is proposed, and the button that applies it. */
export function SuggestionStrip({
  title,
  children,
  action,
  icon: Icon = Sparkles,
  className,
}: {
  action: ReactNode
  children: ReactNode
  className?: string
  icon?: LucideIcon
  title: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-md border border-accent-soft bg-accent-soft/50 p-3 sm:flex-row sm:items-center",
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-accent" />
        <div className="flex min-w-0 flex-col">
          <Eyebrow tone="strong">{title}</Eyebrow>
          <div className="min-w-0 truncate text-sm text-ink">{children}</div>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">{action}</div>
    </div>
  )
}
