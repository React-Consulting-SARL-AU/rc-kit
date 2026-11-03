import type { ReactNode, Ref } from "react"
import { Eyebrow } from "@/components/ui/eyebrow"

export interface PageHeaderProps {
  actions?: ReactNode
  /** The node `PageActionsProvider` portals into, when child routes fill the actions. */
  actionsRef?: Ref<HTMLDivElement>
  description?: string
  eyebrow?: string
  title: string
}

export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
  actionsRef,
}: PageHeaderProps) {
  return (
    <header className="reveal mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-prose leading-snug text-ink-2">{description}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 gap-2 empty:hidden" ref={actionsRef}>
        {actions}
      </div>
    </header>
  )
}
