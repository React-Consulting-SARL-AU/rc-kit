import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** The class for each link: the router marks the current one with `aria-current="page"` or `data-status="active"`. */
export const SECTION_TAB_CLASS_NAME =
  "flex min-h-9 flex-1 shrink-0 items-center justify-center whitespace-nowrap rounded-sm px-4 text-sm font-medium text-ink-3 transition-colors duration-200 ease-out-expo hover:text-ink focus-visible:outline-2 focus-visible:outline-accent aria-[current=page]:bg-surface aria-[current=page]:text-ink aria-[current=page]:shadow-sm data-[status=active]:bg-surface data-[status=active]:text-ink data-[status=active]:shadow-sm pointer-coarse:min-h-11 sm:flex-none"

/** Sub-pages of a section as one grouped control; pass router links styled with `SECTION_TAB_CLASS_NAME`. */
export function SectionTabs({
  label,
  className,
  children,
}: {
  children: ReactNode
  className?: string
  label: string
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "mb-6 flex w-full gap-0.5 overflow-x-auto rounded-md border border-line bg-paper p-0.5 [scrollbar-width:none] sm:inline-flex sm:w-auto",
        className
      )}
    >
      {children}
    </nav>
  )
}
