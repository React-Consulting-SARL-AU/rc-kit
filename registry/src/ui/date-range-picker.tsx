import type { Popover } from "@base-ui/react/popover"
import { CalendarRange } from "lucide-react"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  type CalendarControlProps,
  CalendarPopover,
} from "@/components/ui/calendar-popover"
import { Checkbox } from "@/components/ui/checkbox"
import { DEFAULT_DAY_FORMAT } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { useUiLabels } from "@/lib/ui-labels"
import { clampDay, formatDay, monthStart, todayIso } from "@/lib/calendar-days"

export interface DateRange {
  /** An ISO day, YYYY-MM-DD, or empty while nothing is picked. */
  from: string
  /** Null when the period has no end yet. */
  to: string | null
}

export interface RangeTimes {
  from: string
  to: string
}

export interface DateRangePickerProps extends CalendarControlProps {
  allowOpenEnd?: boolean
  clearable?: boolean
  max?: string
  min?: string
  onTimesChange?: (times: RangeTimes) => void
  onValueChange: (range: DateRange) => void
  summaryFormat?: Intl.DateTimeFormatOptions
  times?: RangeTimes
  value: DateRange
}

export const EMPTY_DATE_RANGE: DateRange = { from: "", to: null }

function rangeSummary(
  { from, to }: DateRange,
  format: (day: string) => string,
  times: RangeTimes | undefined
): string | null {
  if (!from && !to) {
    return null
  }

  if (from === to && !times) {
    return format(from)
  }

  const start = from ? format(from) : "…"
  const end = to ? format(to) : "…"

  return times
    ? `${start} · ${times.from} → ${end} · ${times.to}`
    : `${start} → ${end}`
}

/** One control for a whole period: the first tap sets the start, the second the end. */
export function DateRangePicker({
  allowOpenEnd = false,
  clearable = false,
  max,
  min,
  onTimesChange,
  onValueChange,
  placeholder,
  summaryFormat = DEFAULT_DAY_FORMAT,
  times,
  value,
  ...control
}: DateRangePickerProps) {
  const labels = useUiLabels()
  const baseId = useId()
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<string | null>(null)
  const [openEnd, setOpenEnd] = useState(false)

  const hasValue = Boolean(value.from || value.to)
  const firstDay = value.from || value.to || todayIso()

  const handleOpenChange = (
    next: boolean,
    details: Popover.Root.ChangeEventDetails
  ) => {
    setOpen(next)

    if (next) {
      setOpenEnd(Boolean(value.from) && value.to === null)

      return
    }

    if (anchor && details.reason !== "escape-key") {
      onValueChange({ from: anchor, to: anchor })
    }

    setAnchor(null)
  }

  const commit = (range: DateRange) => {
    onValueChange(range)
    setAnchor(null)

    if (!times) {
      setOpen(false)
    }
  }

  const pick = (day: string) => {
    if (openEnd) {
      commit({ from: day, to: null })

      return
    }

    if (!anchor) {
      setAnchor(day)

      return
    }

    commit(day < anchor ? { from: day, to: anchor } : { from: anchor, to: day })
  }

  const toggleOpenEnd = (checked: boolean) => {
    const from = anchor ?? value.from

    setOpenEnd(checked)
    setAnchor(null)

    if (from) {
      onValueChange({ from, to: checked ? null : from })
    }
  }

  const confirm = () => {
    if (anchor) {
      onValueChange({ from: anchor, to: anchor })
      setAnchor(null)
    }

    setOpen(false)
  }

  const clear = () => {
    onValueChange(EMPTY_DATE_RANGE)
    setAnchor(null)
    setOpen(false)
  }

  return (
    <CalendarPopover
      {...control}
      icon={CalendarRange}
      onOpenChange={handleOpenChange}
      open={open}
      placeholder={placeholder ?? labels.pickPeriod}
      summary={rangeSummary(
        value,
        (day) => formatDay(day, labels.locale, summaryFormat),
        times
      )}
    >
      <Calendar
        initialMonth={monthStart(clampDay(firstDay, min, max))}
        max={max}
        min={min}
        onPick={pick}
        previewFrom={anchor}
        selection={{ from: value.from, to: value.to ?? "" }}
      />
      {times && onTimesChange ? (
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
          <label
            className="flex flex-col gap-1.5 text-sm font-medium text-ink-2"
            htmlFor={`${baseId}-start-time`}
          >
            {labels.startTime}
            <Input
              id={`${baseId}-start-time`}
              onChange={(event) =>
                onTimesChange({ ...times, from: event.target.value })
              }
              type="time"
              value={times.from}
            />
          </label>
          <label
            className="flex flex-col gap-1.5 text-sm font-medium text-ink-2"
            htmlFor={`${baseId}-end-time`}
          >
            {labels.endTime}
            <Input
              disabled={!value.to}
              id={`${baseId}-end-time`}
              onChange={(event) =>
                onTimesChange({ ...times, to: event.target.value })
              }
              type="time"
              value={times.to}
            />
          </label>
        </div>
      ) : null}
      <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
        {allowOpenEnd ? (
          <Checkbox
            checked={openEnd}
            className="py-0"
            id={`${baseId}-open-end`}
            label={labels.openEnd}
            onCheckedChange={toggleOpenEnd}
          />
        ) : null}
        <div className="flex min-h-9 items-center justify-between gap-2">
          <span aria-live="polite" className="text-xs text-ink-3">
            {anchor ? labels.pickEnd : labels.pickStart}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {clearable && (hasValue || anchor) ? (
              <Button onClick={clear} size="sm" variant="ghost">
                {labels.clearDate}
              </Button>
            ) : null}
            {times || allowOpenEnd ? (
              <Button onClick={confirm} size="sm" variant="primary">
                {labels.ok}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </CalendarPopover>
  )
}
