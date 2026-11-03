import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** A `divide-y` list inside a card or a framed surface. */
export function List({
  children,
  className,
  framed = false,
  label,
}: {
  children: ReactNode
  className?: string
  framed?: boolean
  label?: string
}) {
  return (
    <ul
      aria-label={label}
      className={cn(
        "divide-y divide-line",
        framed && "rounded-lg border border-line bg-surface",
        className
      )}
    >
      {children}
    </ul>
  )
}

/** One row: an optional square (avatar, swatch, icon), a title, a meta line, actions at the end. */
export function ListRow({
  media,
  title,
  meta,
  actions,
  className,
}: {
  actions?: ReactNode
  className?: string
  media?: ReactNode
  meta?: ReactNode
  title: ReactNode
}) {
  return (
    <li
      className={cn(
        "flex min-h-16 items-center gap-3 px-5 py-3 sm:px-6",
        className
      )}
    >
      {media ? <div className="flex shrink-0">{media}</div> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="min-w-0 truncate font-medium leading-snug text-ink">
          {title}
        </div>
        {meta ? <div className="min-w-0 text-sm text-ink-3">{meta}</div> : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-1">{actions}</div>
      ) : null}
    </li>
  )
}
