import { Popover } from "@base-ui/react/popover"
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { CONTROL_CLASS_NAME, Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tooltip } from "@/components/ui/tooltip"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface DateRange {
  /** An ISO day, YYYY-MM-DD. */
  from: string
  /** Null when the period has no end yet. */
  to: string | null
}

export interface RangeTimes {
  from: string
  to: string
}

export interface DateRangePickerProps {
  allowOpenEnd?: boolean
  id: string
  label: string
  /** The first day that can be picked, YYYY-MM-DD. */
  min?: string
  onChange: (range: DateRange) => void
  onTimesChange?: (times: RangeTimes) => void
  /** How each day reads in the trigger; the day, short month and year by default. */
  summaryFormat?: Intl.DateTimeFormatOptions
  times?: RangeTimes
  value: DateRange
}

const DAY_MS = 86_400_000

const DEFAULT_SUMMARY_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
}

function utcDay(day: string): Date {
  return new Date(`${day}T12:00:00Z`)
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`
}

export function addMonths(month: string, count: number): string {
  const date = utcDay(month)

  return isoDay(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1))
  )
}

/** Whole weeks, Monday first, covering the month: what a calendar grid draws. */
export function monthDays(month: string): string[] {
  const first = utcDay(month)
  const offset = (first.getUTCDay() + 6) % 7
  const start = first.getTime() - offset * DAY_MS
  const nextMonth = addMonths(month, 1)
  const days: string[] = []

  for (let index = 0; ; index += 1) {
    const day = isoDay(new Date(start + index * DAY_MS))

    if (day >= nextMonth && index % 7 === 0) {
      return days
    }

    days.push(day)
  }
}

function formatDay(
  day: string,
  locale: string,
  format: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat(locale, { ...format, timeZone: "UTC" }).format(
    utcDay(day)
  )
}

function formatMonth(month: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(utcDay(month))
}

function weekdayInitials(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  })

  return [1, 2, 3, 4, 5, 6, 7].map((day) =>
    format.format(new Date(Date.UTC(2024, 0, day))).slice(0, 2)
  )
}

/** One control for a whole period: the first tap sets the start, the second the end. */
export function DateRangePicker({
  id,
  label,
  value,
  onChange,
  min,
  times,
  onTimesChange,
  allowOpenEnd = false,
  summaryFormat = DEFAULT_SUMMARY_FORMAT,
}: DateRangePickerProps) {
  const labels = useUiLabels()
  const { locale } = labels
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(monthStart(value.from))
  const [picking, setPicking] = useState<"from" | "to">("from")
  const { to } = value

  const pick = (day: string) => {
    if (picking === "from" || !to || day < value.from) {
      onChange({ from: day, to: day })
      setPicking("to")

      return
    }

    onChange({ from: value.from, to: day })
    setPicking("from")
  }

  const summary = [
    `${formatDay(value.from, locale, summaryFormat)}${times ? ` · ${times.from}` : ""}`,
    to
      ? `${formatDay(to, locale, summaryFormat)}${times ? ` · ${times.to}` : ""}`
      : "…",
  ].join("  →  ")

  const navButton =
    "grid size-9 place-items-center rounded-sm text-ink-2 hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent pointer-coarse:size-11"

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Popover.Root
        onOpenChange={(next) => {
          setOpen(next)

          if (next) {
            setMonth(monthStart(value.from))
            setPicking("from")
          }
        }}
        open={open}
      >
        <Popover.Trigger
          className={cn(
            CONTROL_CLASS_NAME,
            "flex cursor-pointer items-center gap-3 px-3 text-left data-[popup-open]:border-accent"
          )}
          id={id}
        >
          <CalendarRange
            aria-hidden="true"
            className="size-4 shrink-0 text-ink-3"
          />
          <span className="min-w-0 flex-1 truncate">{summary}</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            align="start"
            className="z-70"
            collisionPadding={12}
            sideOffset={6}
          >
            <Popover.Popup className="w-[min(22rem,calc(100vw-1.5rem))] rounded-lg border border-line bg-surface p-3 shadow-lg outline-none transition-[opacity,transform] duration-200 ease-out-expo data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0">
              <div className="mb-2 flex items-center justify-between">
                <Tooltip label={labels.previousMonth}>
                  <button
                    className={navButton}
                    onClick={() => setMonth(addMonths(month, -1))}
                    type="button"
                  >
                    <ChevronLeft aria-hidden="true" className="size-4" />
                  </button>
                </Tooltip>
                <span className="text-sm font-semibold capitalize text-ink">
                  {formatMonth(month, locale)}
                </span>
                <Tooltip label={labels.nextMonth}>
                  <button
                    className={navButton}
                    onClick={() => setMonth(addMonths(month, 1))}
                    type="button"
                  >
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </button>
                </Tooltip>
              </div>
              <div className="grid grid-cols-7 text-center text-xs font-medium text-ink-3">
                {weekdayInitials(locale).map((weekday, index) => (
                  <span className="py-1" key={`${weekday}-${index}`}>
                    {weekday}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-0.5">
                {monthDays(month).map((day) => {
                  const outside = day.slice(0, 7) !== month.slice(0, 7)
                  const disabled = Boolean(min && day < min)
                  const isStart = day === value.from
                  const isEnd = day === to
                  const inside = Boolean(to && day > value.from && day < to)

                  return (
                    <button
                      aria-label={formatDay(
                        day,
                        locale,
                        DEFAULT_SUMMARY_FORMAT
                      )}
                      aria-pressed={isStart || isEnd}
                      className={cn(
                        "relative h-9 rounded-sm text-sm font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent pointer-coarse:h-11",
                        outside && "text-ink-4",
                        disabled && "cursor-not-allowed opacity-30",
                        inside && "rounded-none bg-accent-soft",
                        (isStart || isEnd) && "bg-accent text-accent-ink",
                        !(isStart || isEnd || disabled) && "hover:bg-ink/5"
                      )}
                      disabled={disabled}
                      key={day}
                      onClick={() => pick(day)}
                      type="button"
                    >
                      {Number(day.slice(8))}
                    </button>
                  )
                })}
              </div>
              {times && onTimesChange ? (
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                  <label
                    className="flex flex-col gap-1.5 text-sm font-medium text-ink-2"
                    htmlFor={`${id}-start-time`}
                  >
                    {labels.startTime}
                    <Input
                      id={`${id}-start-time`}
                      onChange={(event) =>
                        onTimesChange({ ...times, from: event.target.value })
                      }
                      type="time"
                      value={times.from}
                    />
                  </label>
                  <label
                    className="flex flex-col gap-1.5 text-sm font-medium text-ink-2"
                    htmlFor={`${id}-end-time`}
                  >
                    {labels.endTime}
                    <Input
                      disabled={!to}
                      id={`${id}-end-time`}
                      onChange={(event) =>
                        onTimesChange({ ...times, to: event.target.value })
                      }
                      type="time"
                      value={times.to}
                    />
                  </label>
                </div>
              ) : null}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                {allowOpenEnd ? (
                  <Checkbox
                    checked={to === null}
                    className="py-0"
                    id={`${id}-open-end`}
                    label={labels.openEnd}
                    onCheckedChange={(checked) =>
                      onChange({
                        from: value.from,
                        to: checked ? null : value.from,
                      })
                    }
                  />
                ) : (
                  <span className="text-xs text-ink-3">
                    {picking === "to" ? labels.pickEnd : labels.pickStart}
                  </span>
                )}
                <Popover.Close render={<Button size="sm" variant="primary" />}>
                  {labels.ok}
                </Popover.Close>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
