import { Check } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** One step of a long form or a journey: a number (a check once done), a title, a hint, the step's fields. */
export function NumberedStep({
  number,
  title,
  hint,
  done = false,
  className,
  children,
}: {
  children?: ReactNode
  className?: string
  done?: boolean
  hint?: ReactNode
  number: number
  title: string
}) {
  return (
    <section
      className={cn("grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3", className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-8 place-items-center rounded-full text-sm font-semibold leading-none",
          done ? "bg-success text-chalk" : "bg-ink text-chalk"
        )}
      >
        {done ? <Check className="size-4" /> : <span>{number}</span>}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5 self-center">
        <h3 className="font-display text-base font-semibold leading-tight text-ink">
          {title}
        </h3>
        {hint ? <p className="text-sm text-ink-3">{hint}</p> : null}
      </div>
      {children ? (
        <div className="col-span-2 mt-4 flex min-w-0 flex-col gap-4 sm:col-span-1 sm:col-start-2">
          {children}
        </div>
      ) : null}
    </section>
  )
}
