import type { LucideIcon } from "lucide-react"
import { type ReactNode, useId } from "react"
import { CHOICE_HINT_CLASS_NAME } from "@/components/ui/checkbox"
import { LABEL_CLASS_NAME } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export interface ChoiceOption<Value extends string> {
  /** A short tag after the label, usually a `Badge`. */
  badge?: ReactNode
  disabled?: boolean
  hint?: ReactNode
  icon?: LucideIcon
  label: string
  value: Value
}

export interface ChoiceCardsProps<Value extends string> {
  className?: string
  columns?: 1 | 2 | 3
  hideLabel?: boolean
  hint?: ReactNode
  label: string
  onChange: (value: Value) => void
  options: readonly ChoiceOption<Value>[]
  value: Value
}

const COLUMNS = {
  1: "grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
} as const

/** One choice among a few that each deserve a sentence: radio buttons as big tappable cards. */
export function ChoiceCards<Value extends string>({
  label,
  hint,
  options,
  value,
  onChange,
  columns = 2,
  hideLabel = false,
  className,
}: ChoiceCardsProps<Value>) {
  const name = useId()
  const hintId = hint ? `${name}-hint` : undefined

  return (
    <fieldset aria-describedby={hintId} className={cn("min-w-0", className)}>
      <legend className={hideLabel ? "sr-only" : cn(LABEL_CLASS_NAME, "mb-2")}>
        {label}
      </legend>
      <div className={cn("grid gap-2", COLUMNS[columns])}>
        {options.map((option) => {
          const Icon = option.icon
          const optionHintId = option.hint
            ? `${name}-${option.value}-hint`
            : undefined

          return (
            <label
              className={cn(
                "relative flex min-h-14 cursor-pointer items-start gap-3 rounded-md border border-line bg-surface px-3.5 py-3",
                "transition-[border-color,box-shadow,background-color] duration-200 ease-out-expo hover:border-line-strong",
                "has-checked:border-accent has-checked:bg-accent-soft has-checked:ring-1 has-checked:ring-accent",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                "has-disabled:cursor-not-allowed has-disabled:opacity-55"
              )}
              key={option.value}
            >
              <span className="relative flex h-6 shrink-0 items-center">
                <input
                  aria-describedby={optionHintId}
                  checked={option.value === value}
                  className="peer sr-only"
                  disabled={option.disabled}
                  name={name}
                  onChange={() => onChange(option.value)}
                  type="radio"
                  value={option.value}
                />
                <span
                  aria-hidden="true"
                  className="grid size-5 place-items-center rounded-full border-2 border-line-strong bg-surface transition-colors duration-150 peer-checked:border-accent [&>span]:scale-0 [&>span]:transition-transform [&>span]:duration-200 [&>span]:ease-out-expo peer-checked:[&>span]:scale-100"
                >
                  <span className="size-2.5 rounded-full bg-accent" />
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-2 text-sm font-medium leading-6 text-ink">
                  {Icon ? (
                    <Icon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ink-3"
                    />
                  ) : null}
                  {option.label}
                  {option.badge ? (
                    <span className="ml-auto flex shrink-0">
                      {option.badge}
                    </span>
                  ) : null}
                </span>
                {option.hint ? (
                  <span className={CHOICE_HINT_CLASS_NAME} id={optionHintId}>
                    {option.hint}
                  </span>
                ) : null}
              </span>
            </label>
          )
        })}
      </div>
      {hint ? (
        <p className={cn(CHOICE_HINT_CLASS_NAME, "mt-2")} id={hintId}>
          {hint}
        </p>
      ) : null}
    </fieldset>
  )
}
