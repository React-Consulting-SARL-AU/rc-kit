import { LABEL_CLASS_NAME } from "@/components/ui/label"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const

/** ISO weekday 1 (Monday) to 7; 2024-01-01 is a Monday, so day n falls on 2024-01-0n. */
export function weekdayName(
  day: number,
  locale: string,
  width: "long" | "short" = "long"
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: width,
  }).format(new Date(Date.UTC(2024, 0, day)))
}

/** Several days of the week, as ISO numbers (1 = Monday). */
export function WeekdayPicker({
  label,
  onChange,
  value,
  className,
}: {
  className?: string
  label: string
  onChange: (weekdays: number[]) => void
  value: number[]
}) {
  const { locale } = useUiLabels()

  const toggle = (day: number) =>
    onChange(
      value.includes(day)
        ? value.filter((entry) => entry !== day)
        : [...value, day].toSorted((a, b) => a - b)
    )

  return (
    <fieldset className={cn("flex min-w-0 flex-col", className)}>
      <legend className={cn(LABEL_CLASS_NAME, "mb-2")}>{label}</legend>
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((day) => {
          const active = value.includes(day)

          return (
            <button
              aria-label={weekdayName(day, locale)}
              aria-pressed={active}
              className={cn(
                "grid min-h-10 place-items-center rounded-md border text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent pointer-coarse:min-h-11",
                active
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
              )}
              key={day}
              onClick={() => toggle(day)}
              type="button"
            >
              {weekdayName(day, locale, "short").replace(".", "")}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
