import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

const COLUMNS = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
} as const

const SHARED_ROWS =
  "[&>*:not([data-inline-control])]:row-span-3 [&>*:not([data-inline-control])]:grid [&>*:not([data-inline-control])]:grid-rows-subgrid [&>*:not([data-inline-control])]:content-start [&>*:not([data-inline-control])]:gap-y-2"

/** Side-by-side fields share label, control and hint rows; checkboxes and switches keep their own. */
export function FieldGrid({
  children,
  columns = 2,
  className,
}: {
  children: ReactNode
  className?: string
  columns?: keyof typeof COLUMNS
}) {
  return (
    <div
      className={cn(
        "grid gap-x-4 gap-y-5",
        SHARED_ROWS,
        COLUMNS[columns],
        className
      )}
    >
      {children}
    </div>
  )
}
