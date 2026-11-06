import type { ComponentProps, CSSProperties, InputHTMLAttributes } from "react"
import { joinIds, useFieldControl } from "@/components/ui/field"
import { cn } from "@/lib/utils"

export interface InputProps extends ComponentProps<"input"> {
  /** A short unit shown inside the end of the box: €, km, min. */
  unit?: string
}

export const CONTROL_CLASS_NAME = cn(
  "min-h-10 w-full rounded-md border border-line bg-surface text-base leading-snug text-ink sm:text-sm",
  "transition-[border-color,box-shadow,background-color] duration-200 ease-out-expo",
  "hover:border-line-strong",
  "focus-visible:border-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent/20",
  "disabled:cursor-not-allowed disabled:border-dashed disabled:bg-paper disabled:text-ink-3 disabled:hover:border-line",
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20"
)

export function useControlAria({
  id,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
}: {
  "aria-describedby"?: string
  "aria-invalid"?: InputHTMLAttributes<HTMLElement>["aria-invalid"]
  id?: string
}) {
  const field = useFieldControl(id)

  return {
    "aria-describedby": joinIds(describedBy, field.describedBy),
    "aria-invalid": invalid ?? field.invalid,
    id: field.id,
  }
}

export function Input({ className, unit, ...props }: InputProps) {
  const aria = useControlAria(props)

  if (!unit) {
    return (
      <input
        className={cn(
          CONTROL_CLASS_NAME,
          "px-3 placeholder:text-ink-3",
          className
        )}
        {...props}
        {...aria}
      />
    )
  }

  const unitStyle = { "--unit-chars": unit.length } as CSSProperties

  return (
    <div className={cn("relative", className)} style={unitStyle}>
      <input
        className={cn(
          CONTROL_CLASS_NAME,
          "pr-[max(2.75rem,calc(var(--unit-chars)*1ch+1.5rem))] pl-3 placeholder:text-ink-3"
        )}
        {...props}
        {...aria}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 grid min-w-10 place-items-center px-3 text-sm font-medium text-ink-3"
      >
        {unit}
      </span>
    </div>
  )
}
