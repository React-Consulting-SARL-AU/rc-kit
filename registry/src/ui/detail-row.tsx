import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function DetailRow({
  label,
  children,
  className,
}: {
  children: ReactNode
  className?: string
  label: string
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4 py-1.5 text-sm",
        className
      )}
    >
      <span className="text-ink-3">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  )
}
