import { type CSSProperties, useId } from "react"
import { cn } from "@/lib/utils"

export interface FilterChip<Value extends string> {
  count?: number
  label: string
  /** A colour dot before the label: any CSS colour, such as `var(--color-success)`. */
  swatch?: string
  value: Value
}

/** One filter value among a few, as a row of chips that scrolls on a phone. */
export function FilterChips<Value extends string>({
  label,
  options,
  value,
  onChange,
  hideLabel = false,
}: {
  hideLabel?: boolean
  label: string
  onChange: (value: Value) => void
  options: readonly FilterChip<Value>[]
  value: Value
}) {
  const name = useId()

  return (
    <fieldset className="min-w-0">
      <legend
        className={
          hideLabel ? "sr-only" : "mb-2 text-xs font-medium text-ink-3"
        }
      >
        {label}
      </legend>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {options.map((option) => {
          const selected = option.value === value

          return (
            <label
              className={cn(
                "flex min-h-9 shrink-0 cursor-pointer select-none items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent pointer-coarse:min-h-11",
                selected
                  ? "border-ink bg-ink text-chalk"
                  : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
              )}
              key={option.value}
            >
              <input
                checked={selected}
                className="sr-only"
                name={name}
                onChange={() => onChange(option.value)}
                type="radio"
                value={option.value}
              />
              {option.swatch ? (
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full bg-(--swatch)"
                  style={{ "--swatch": option.swatch } as CSSProperties}
                />
              ) : null}
              {option.label}
              {option.count ? (
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums leading-5",
                    selected ? "bg-chalk text-ink" : "bg-accent text-accent-ink"
                  )}
                >
                  {option.count}
                </span>
              ) : null}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
