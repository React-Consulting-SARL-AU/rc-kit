import { ChevronLeft, ChevronRight } from "lucide-react"
import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { IconButton } from "@/components/ui/icon-button"
import { useUiLabels } from "@/lib/ui-labels"
import {
  addDays,
  addMonths,
  clampDay,
  formatDay,
  monthStart,
  monthWeeks,
  todayIso,
  weekStart,
  weekdayNames,
} from "@/lib/calendar-days"
import { cn } from "@/lib/utils"

export interface CalendarSelection {
  from: string
  to: string
}

export interface CalendarProps {
  initialMonth: string
  max?: string
  min?: string
  onPick: (day: string) => void
  previewFrom?: string | null
  selection: CalendarSelection
}

const DAY_LABEL_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "long",
  weekday: "long",
  year: "numeric",
}

export const CALENDAR_ACTIVE_DAY_SELECTOR = '[data-day][tabindex="0"]'

const KEY_MOVES: Record<string, (day: string) => string> = {
  ArrowDown: (day) => addDays(day, 7),
  ArrowLeft: (day) => addDays(day, -1),
  ArrowRight: (day) => addDays(day, 1),
  ArrowUp: (day) => addDays(day, -7),
  End: (day) => addDays(weekStart(day), 6),
  Home: weekStart,
  PageDown: (day) => addMonths(day, 1),
  PageUp: (day) => addMonths(day, -1),
}

function sortedDays(first: string, second: string): [string, string] {
  return first <= second ? [first, second] : [second, first]
}

function CalendarDays({
  max,
  min,
  month,
  onMonthChange,
  onPick,
  previewFrom,
  selection,
}: Omit<CalendarProps, "initialMonth"> & {
  month: string
  onMonthChange: (month: string) => void
}) {
  const { locale } = useUiLabels()
  const gridRef = useRef<HTMLDivElement>(null)
  const moveFocus = useRef(false)
  const [focusedDay, setFocusedDay] = useState<string | null>(null)
  const [hoveredDay, setHoveredDay] = useState<string | null>(null)

  const today = todayIso()
  const weeks = monthWeeks(month)
  const isDisabled = (day: string) => clampDay(day, min, max) !== day
  const selectable = weeks
    .flat()
    .filter((day) => monthStart(day) === month && !isDisabled(day))
  const activeDay = [
    focusedDay,
    previewFrom,
    selection.from,
    selection.to,
    today,
  ].find((day) => day && selectable.includes(day))
  const tabbableDay = activeDay ?? selectable[0]

  const previewTo = hoveredDay ?? focusedDay ?? previewFrom
  const [start, end] =
    previewFrom && previewTo
      ? sortedDays(previewFrom, previewTo)
      : [selection.from, selection.to]

  useEffect(() => {
    if (!moveFocus.current) {
      return
    }

    moveFocus.current = false
    gridRef.current
      ?.querySelector<HTMLElement>(CALENDAR_ACTIVE_DAY_SELECTOR)
      ?.focus()
  }, [tabbableDay])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = KEY_MOVES[event.key]

    if (!move || !tabbableDay) {
      return
    }

    event.preventDefault()

    const next = clampDay(move(tabbableDay), min, max)

    moveFocus.current = true
    setFocusedDay(next)
    onMonthChange(monthStart(next))
  }

  return (
    <div
      aria-label={formatDay(month, locale, { month: "long", year: "numeric" })}
      className="flex flex-col gap-y-0.5"
      onKeyDown={handleKeyDown}
      onPointerLeave={() => setHoveredDay(null)}
      ref={gridRef}
      role="grid"
      tabIndex={-1}
    >
      <div className="grid grid-cols-7" role="row">
        {weekdayNames(locale).map((weekday) => (
          <span
            aria-label={weekday.long}
            className="py-1 text-center text-xs font-medium text-ink-3"
            key={weekday.long}
            role="columnheader"
          >
            {weekday.short}
          </span>
        ))}
      </div>
      {weeks.map((week) => (
        <div className="grid grid-cols-7" key={week[0]} role="row">
          {week.map((day) => {
            const outside = monthStart(day) !== month
            const disabled = isDisabled(day)
            const isStart = day === start
            const isEnd = day === end
            const isEdge = isStart || isEnd
            const inBand = Boolean(start && end && day >= start && day <= end)

            return (
              <div
                aria-selected={isEdge || inBand}
                className={cn(
                  inBand && start !== end && "bg-accent-soft",
                  isStart && "rounded-l-sm",
                  isEnd && "rounded-r-sm"
                )}
                key={day}
                role="gridcell"
              >
                <button
                  aria-current={day === today ? "date" : undefined}
                  aria-label={formatDay(day, locale, DAY_LABEL_FORMAT)}
                  className={cn(
                    "h-9 w-full rounded-sm text-sm font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent pointer-coarse:h-11",
                    outside ? "text-ink-3" : "text-ink",
                    day === today && "underline underline-offset-4",
                    disabled && "cursor-not-allowed opacity-30",
                    isEdge && "bg-accent text-accent-ink",
                    !isEdge && !disabled && "hover:bg-ink/5"
                  )}
                  data-day={day}
                  disabled={disabled}
                  onClick={() => {
                    setFocusedDay(day)
                    onMonthChange(monthStart(day))
                    onPick(day)
                  }}
                  onFocus={() => setFocusedDay(day)}
                  onPointerEnter={() => setHoveredDay(day)}
                  tabIndex={day === tabbableDay ? 0 : -1}
                  type="button"
                >
                  {Number(day.slice(8))}
                </button>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function CalendarMonths({
  max,
  min,
  month,
  onMonthChange,
  year,
}: {
  max?: string
  min?: string
  month: string
  onMonthChange: (month: string) => void
  year: string
}) {
  const { locale } = useUiLabels()

  return (
    <div className="grid grid-cols-3 gap-1">
      {Array.from({ length: 12 }, (_, index) => {
        const candidate = `${year}-${String(index + 1).padStart(2, "0")}-01`
        const disabled = Boolean(
          (max && candidate > max) || (min && addMonths(candidate, 1) <= min)
        )
        const selected = candidate === month

        return (
          <button
            aria-pressed={selected}
            className={cn(
              "h-11 rounded-sm text-sm font-medium capitalize text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
              disabled && "cursor-not-allowed opacity-30",
              selected && "bg-accent text-accent-ink",
              !selected && !disabled && "hover:bg-ink/5"
            )}
            disabled={disabled}
            key={candidate}
            onClick={() => onMonthChange(candidate)}
            type="button"
          >
            {formatDay(candidate, locale, { month: "short" })}
          </button>
        )
      })}
    </div>
  )
}

export function Calendar({ initialMonth, ...props }: CalendarProps) {
  const labels = useUiLabels()
  const [month, setMonth] = useState(initialMonth)
  const [choosingMonth, setChoosingMonth] = useState(false)

  const step = choosingMonth ? 12 : 1
  const title = formatDay(
    month,
    labels.locale,
    choosingMonth ? { year: "numeric" } : { month: "long", year: "numeric" }
  )

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <IconButton
          icon={ChevronLeft}
          label={choosingMonth ? labels.previousYear : labels.previousMonth}
          onClick={() => setMonth(addMonths(month, -step))}
        />
        <button
          aria-expanded={choosingMonth}
          aria-label={`${labels.chooseMonth} : ${title}`}
          className="min-h-9 rounded-sm px-3 text-sm font-semibold capitalize text-ink transition-colors duration-150 hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => setChoosingMonth(!choosingMonth)}
          type="button"
        >
          {title}
        </button>
        <IconButton
          icon={ChevronRight}
          label={choosingMonth ? labels.nextYear : labels.nextMonth}
          onClick={() => setMonth(addMonths(month, step))}
        />
      </div>
      {choosingMonth ? (
        <CalendarMonths
          max={props.max}
          min={props.min}
          month={month}
          onMonthChange={(next) => {
            setMonth(next)
            setChoosingMonth(false)
          }}
          year={month.slice(0, 4)}
        />
      ) : (
        <CalendarDays {...props} month={month} onMonthChange={setMonth} />
      )}
    </div>
  )
}
