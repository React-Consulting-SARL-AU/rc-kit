import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function FormSection({
  title,
  description,
  action,
  children,
  className,
}: {
  action?: ReactNode
  children: ReactNode
  className?: string
  description?: ReactNode
  title: string
}) {
  return (
    <section className={cn("flex flex-col gap-4", className)}>
      <header className="flex flex-col gap-1 border-b border-line pb-2.5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold leading-tight text-ink">
            {title}
          </h3>
          {action}
        </div>
        {description ? (
          <p className="text-sm leading-snug text-ink-3">{description}</p>
        ) : null}
      </header>
      {children}
    </section>
  )
}
