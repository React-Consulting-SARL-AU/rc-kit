import type { LabelHTMLAttributes } from "react"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  optional?: boolean
  required?: boolean
}

export const LABEL_CLASS_NAME = "text-sm font-medium leading-5 text-ink"

export function Label({
  className,
  children,
  optional = false,
  required = false,
  ...props
}: LabelProps) {
  const labels = useUiLabels()

  return (
    <label className={cn(LABEL_CLASS_NAME, className)} {...props}>
      {children}
      {required ? (
        <>
          <span aria-hidden="true" className="ml-0.5 text-danger">
            *
          </span>
          <span className="sr-only"> ({labels.required})</span>
        </>
      ) : null}
      {optional && !required ? (
        <span className="ml-1.5 text-xs font-normal text-ink-3">
          {labels.optional}
        </span>
      ) : null}
    </label>
  )
}
