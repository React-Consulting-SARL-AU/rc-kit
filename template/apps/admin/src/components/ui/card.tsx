import type { ReactNode } from "react"
import { Eyebrow } from "@/components/ui/eyebrow"
import { cn } from "@/lib/utils"

export interface CardProps {
  actions?: ReactNode
  children: ReactNode
  className?: string
  description?: string
  eyebrow?: string
  /** No padding around the body: for a `List`, a table or a picture. */
  flush?: boolean
  title?: string
}

export function Card({
  title,
  eyebrow,
  description,
  actions,
  flush = false,
  children,
  className,
}: CardProps) {
  return (
    <section
      className={cn("rounded-lg border border-line bg-surface", className)}
    >
      {title ? (
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex min-w-0 flex-col gap-1">
            {eyebrow ? <Eyebrow tone="accent">{eyebrow}</Eyebrow> : null}
            <h2 className="font-display text-lg font-semibold leading-tight text-ink">
              {title}
            </h2>
            {description ? (
              <p className="text-sm leading-snug text-ink-2">{description}</p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex shrink-0 items-center gap-2">{actions}</div>
          ) : null}
        </header>
      ) : null}
      <div className={flush ? undefined : "px-5 py-5 sm:px-6"}>{children}</div>
    </section>
  )
}
