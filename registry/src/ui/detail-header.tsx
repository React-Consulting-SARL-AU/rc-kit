import type { ReactNode } from "react"
import { Eyebrow } from "@/components/ui/eyebrow"

/** The top of a detail page: tags, the thing's name, a line about it, its actions (two per row on a phone). */
export function DetailHeader({
  eyebrow,
  badges,
  title,
  subtitle,
  media,
  actions,
}: {
  actions?: ReactNode
  badges?: ReactNode
  eyebrow?: string
  /** A photo or an avatar before the text. */
  media?: ReactNode
  subtitle?: ReactNode
  title: string
}) {
  return (
    <header className="reveal mb-6 flex flex-col gap-5 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex min-w-0 items-start gap-4 sm:gap-5">
        {media ? <div className="shrink-0">{media}</div> : null}
        <div className="flex min-w-0 flex-col gap-2">
          {eyebrow || badges ? (
            <div className="flex flex-wrap items-center gap-2">
              {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
              {badges}
            </div>
          ) : null}
          <h1 className="break-words font-display text-3xl font-semibold leading-tight tracking-tight text-ink">
            {title}
          </h1>
          {subtitle ? (
            <div className="leading-snug text-ink-2">{subtitle}</div>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end [&>*:last-child:nth-child(odd)]:col-span-2">
          {actions}
        </div>
      ) : null}
    </header>
  )
}
