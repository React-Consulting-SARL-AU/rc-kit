import { Select } from "@/components/ui/select"
import { useUiLabels } from "@/lib/ui-labels"

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)

// A leap year, so 29 February stays a valid day of a yearly period.
const REFERENCE_YEAR = 2024

const pad = (value: number) => String(value).padStart(2, "0")

function partsOf(value: string): [number, number] {
  const [month = "1", day = "1"] = value.split("-")

  return [Number(month) || 1, Number(day) || 1]
}

export function daysInMonth(month: number): number {
  return new Date(Date.UTC(REFERENCE_YEAR, month, 0)).getUTCDate()
}

export function formatMonthDay(value: string, locale: string): string {
  const [month, day] = partsOf(value)

  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(REFERENCE_YEAR, month - 1, day)))
}

/** A day of the year without its year, stored as MM-DD: the start of a season, a yearly closing. */
export function MonthDaySelect({
  id,
  dayLabel,
  monthLabel,
  onChange,
  value,
}: {
  /** Accessible names of the two selects, such as "Jour de début" and "Mois de début". */
  dayLabel: string
  id: string
  monthLabel: string
  onChange: (value: string) => void
  value: string
}) {
  const { locale } = useUiLabels()
  const [month, day] = partsOf(value)
  const lastDay = daysInMonth(month)
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "long",
    timeZone: "UTC",
  })

  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
      <Select
        aria-label={dayLabel}
        id={id}
        onValueChange={(next) => onChange(`${pad(month)}-${pad(next)}`)}
        options={Array.from({ length: lastDay }, (_, index) => ({
          label: String(index + 1),
          value: index + 1,
        }))}
        value={Math.min(day, lastDay)}
      />
      <Select
        aria-label={monthLabel}
        id={`${id}-month`}
        onValueChange={(next) =>
          onChange(`${pad(next)}-${pad(Math.min(day, daysInMonth(next)))}`)
        }
        options={MONTHS.map((option) => ({
          label: monthName.format(
            new Date(Date.UTC(REFERENCE_YEAR, option - 1, 1))
          ),
          value: option,
        }))}
        value={month}
      />
    </div>
  )
}
