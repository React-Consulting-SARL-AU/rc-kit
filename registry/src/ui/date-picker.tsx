import { CalendarDays } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  type CalendarControlProps,
  CalendarPopover,
} from "@/components/ui/calendar-popover"
import { useUiLabels } from "@/lib/ui-labels"
import { clampDay, formatDay, monthStart, todayIso } from "@/lib/calendar-days"

export const DEFAULT_DAY_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
}

export interface DatePickerProps extends CalendarControlProps {
  clearable?: boolean
  format?: Intl.DateTimeFormatOptions
  max?: string
  min?: string
  onValueChange: (value: string) => void
  value: string
}

export function DatePicker({
  clearable = false,
  format = DEFAULT_DAY_FORMAT,
  max,
  min,
  onValueChange,
  placeholder,
  value,
  ...control
}: DatePickerProps) {
  const labels = useUiLabels()
  const [open, setOpen] = useState(false)

  const choose = (day: string) => {
    onValueChange(day)
    setOpen(false)
  }

  return (
    <CalendarPopover
      {...control}
      icon={CalendarDays}
      onOpenChange={setOpen}
      open={open}
      placeholder={placeholder ?? labels.pickDate}
      summary={value ? formatDay(value, labels.locale, format) : null}
    >
      <Calendar
        initialMonth={monthStart(clampDay(value || todayIso(), min, max))}
        max={max}
        min={min}
        onPick={choose}
        selection={{ from: value, to: value }}
      />
      {clearable && value ? (
        <div className="mt-3 flex justify-end border-t border-line pt-3">
          <Button onClick={() => choose("")} size="sm" variant="ghost">
            {labels.clearDate}
          </Button>
        </div>
      ) : null}
    </CalendarPopover>
  )
}
