import type { ComponentProps } from "react"
import { CONTROL_CLASS_NAME, useControlAria } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type TextareaProps = ComponentProps<"textarea">

export function Textarea({ className, rows = 3, ...props }: TextareaProps) {
  const aria = useControlAria(props)

  return (
    <textarea
      className={cn(
        CONTROL_CLASS_NAME,
        "min-h-0 resize-y px-3 py-2.5 leading-relaxed placeholder:text-ink-3",
        className
      )}
      rows={rows}
      {...props}
      {...aria}
    />
  )
}
