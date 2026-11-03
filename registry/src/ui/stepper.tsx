import { Minus, Plus } from "lucide-react"
import { useId } from "react"
import { LABEL_CLASS_NAME } from "@/components/ui/label"
import { Tooltip } from "@/components/ui/tooltip"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface StepperProps {
  className?: string
  disabled?: boolean
  label: string
  max: number
  min: number
  onChange: (value: number) => void
  value: number
}

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  disabled = false,
  className,
}: StepperProps) {
  const labels = useUiLabels()
  const labelId = useId()
  const button =
    "grid size-10 place-items-center rounded-sm text-ink transition-colors duration-150 hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-ink-4"

  return (
    <fieldset className={cn("flex min-w-0 flex-col", className)}>
      <legend className={cn(LABEL_CLASS_NAME, "mb-2")} id={labelId}>
        {label}
      </legend>
      <div className="flex h-10 items-center justify-between rounded-md border border-line bg-surface transition-colors duration-200 hover:border-line-strong">
        <Tooltip label={labels.decrease(label)}>
          <button
            className={button}
            disabled={disabled || value <= min}
            onClick={() => onChange(Math.max(min, value - 1))}
            type="button"
          >
            <Minus aria-hidden="true" className="size-4" />
          </button>
        </Tooltip>
        <output
          aria-labelledby={labelId}
          aria-live="polite"
          className="min-w-8 text-center text-lg font-semibold tabular-nums leading-none text-ink"
        >
          {value}
        </output>
        <Tooltip label={labels.increase(label)}>
          <button
            className={button}
            disabled={disabled || value >= max}
            onClick={() => onChange(Math.min(max, value + 1))}
            type="button"
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </Tooltip>
      </div>
    </fieldset>
  )
}
