import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export interface EmptyStateProps {
  body?: string
  /** Actions under the text: create the first item, clear the filters. */
  children?: ReactNode
  className?: string
  /** Stands alone on the page in its own bordered surface instead of inside a card. */
  framed?: boolean
  icon: LucideIcon
  title: string
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  framed = false,
  className,
  children,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 px-6 py-10 text-center",
        framed && "rounded-lg border border-line bg-surface",
        className
      )}
    >
      <span className="grid size-12 place-items-center rounded-md border border-dashed border-line-strong text-ink-4">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {body ? <p className="max-w-xs text-sm text-ink-3">{body}</p> : null}
      {children}
    </div>
  )
}
