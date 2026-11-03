import { useId } from "react"
import { LABEL_CLASS_NAME } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export interface SegmentedOption<Value extends string> {
  label: string
  value: Value
}

export interface SegmentedProps<Value extends string> {
  className?: string
  /** Page filters whose meaning is obvious may hide it; form choices always show it. */
  hideLabel?: boolean
  label: string
  onChange: (value: Value) => void
  options: readonly SegmentedOption<Value>[]
  value: Value
}

/** One choice among two to five short options, all visible at once. */
export function Segmented<Value extends string>({
  label,
  options,
  value,
  onChange,
  className,
  hideLabel = false,
}: SegmentedProps<Value>) {
  const name = useId()

  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className={hideLabel ? "sr-only" : cn(LABEL_CLASS_NAME, "mb-2")}>
        {label}
      </legend>
      <div className="flex w-full gap-0.5 overflow-x-auto rounded-md border border-line bg-paper p-0.5 [scrollbar-width:none] sm:w-fit sm:max-w-full">
        {options.map((option) => {
          const active = option.value === value

          return (
            <label
              className={cn(
                "flex min-h-10 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-sm px-3.5 text-sm font-medium transition-colors duration-200 ease-out-expo has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent pointer-fine:sm:min-h-9 sm:flex-none",
                active
                  ? "bg-surface text-ink shadow-sm"
                  : "text-ink-2 hover:text-ink"
              )}
              key={option.value}
            >
              <input
                checked={active}
                className="sr-only"
                name={name}
                onChange={() => onChange(option.value)}
                type="radio"
                value={option.value}
              />
              {option.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
