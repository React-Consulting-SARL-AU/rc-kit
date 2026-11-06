const DAY_MS = 86_400_000

function utcDay(day: string): Date {
  return new Date(`${day}T12:00:00Z`)
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`
}

export function addDays(day: string, count: number): string {
  return isoDay(new Date(utcDay(day).getTime() + count * DAY_MS))
}

export function addMonths(day: string, count: number): string {
  const date = utcDay(day)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + count
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

  return isoDay(
    new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)))
  )
}

export function weekStart(day: string): string {
  return addDays(day, -((utcDay(day).getUTCDay() + 6) % 7))
}

export function monthWeeks(month: string): string[][] {
  const nextMonth = addMonths(month, 1)
  const weeks: string[][] = []

  for (
    let start = weekStart(month);
    start < nextMonth;
    start = addDays(start, 7)
  ) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(start, index)))
  }

  return weeks
}

export function clampDay(day: string, min?: string, max?: string): string {
  if (min && day < min) {
    return min
  }

  return max && day > max ? max : day
}

export function formatDay(
  day: string,
  locale: string,
  format: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat(locale, { ...format, timeZone: "UTC" }).format(
    utcDay(day)
  )
}

export function weekdayNames(
  locale: string
): { long: string; short: string }[] {
  const long = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "long",
  })
  const short = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  })

  return [1, 2, 3, 4, 5, 6, 7].map((day) => {
    const date = new Date(Date.UTC(2024, 0, day))

    return { long: long.format(date), short: short.format(date).slice(0, 2) }
  })
}
