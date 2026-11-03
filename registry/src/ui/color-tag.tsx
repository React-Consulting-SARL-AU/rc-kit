import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** A user-chosen colour next to what it marks: a category, a team, a season. */
export function ColorTag({
  color,
  children,
  chip = false,
  className,
}: {
  /** A stored colour value or a `var(--color-…)` token. */
  color: string
  children: ReactNode
  /** Framed like a badge, for a tag among other tags. */
  chip?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-2",
        chip &&
          "h-7 rounded-sm border border-line bg-surface px-2 text-xs font-medium",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="size-3 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}
