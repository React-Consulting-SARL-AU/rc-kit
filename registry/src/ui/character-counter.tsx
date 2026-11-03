import { cn } from "@/lib/utils"

export interface LengthLimits {
  idealMax: number
  idealMin: number
  max: number
}

export type LengthStatus = "empty" | "short" | "ideal" | "long"

export const SEO_TITLE_LIMITS: LengthLimits = {
  idealMin: 50,
  idealMax: 60,
  max: 70,
}

export const SEO_DESCRIPTION_LIMITS: LengthLimits = {
  idealMin: 140,
  idealMax: 160,
  max: 170,
}

export function lengthStatus(
  length: number,
  limits: LengthLimits
): LengthStatus {
  if (length === 0) {
    return "empty"
  }

  if (length < limits.idealMin) {
    return "short"
  }

  return length <= limits.idealMax ? "ideal" : "long"
}

const STATUS_STYLES: Record<LengthStatus, { bar: string; text: string }> = {
  empty: { bar: "bg-line-strong", text: "text-ink-3" },
  short: { bar: "bg-warn", text: "text-warn" },
  ideal: { bar: "bg-success", text: "text-success" },
  long: { bar: "bg-danger", text: "text-danger" },
}

export const FRENCH_LENGTH_LABELS: Record<LengthStatus, string> = {
  empty: "automatique",
  short: "un peu court",
  ideal: "idéal",
  long: "risque d'être coupé",
}

export interface CharacterCounterProps {
  className?: string
  id?: string
  /** Words for each status; French by default. */
  labels?: Record<LengthStatus, string>
  length: number
  limits: LengthLimits
}

/** A length gauge with its ideal band, for a title or a meta description; link it to the field with `aria-describedby`. */
export function CharacterCounter({
  length,
  limits,
  labels = FRENCH_LENGTH_LABELS,
  className,
  id,
}: CharacterCounterProps) {
  const status = lengthStatus(length, limits)
  const style = STATUS_STYLES[status]

  return (
    <span
      className={cn("mt-1.5 flex items-center gap-2.5 text-xs", className)}
      id={id}
    >
      <span
        aria-hidden="true"
        className="relative h-1 flex-1 overflow-hidden rounded-full bg-line"
      >
        <span
          className="absolute inset-y-0 bg-success-soft"
          style={{
            left: `${(limits.idealMin / limits.max) * 100}%`,
            width: `${((limits.idealMax - limits.idealMin) / limits.max) * 100}%`,
          }}
        />
        <span
          className={cn(
            "absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-300",
            style.bar
          )}
          style={{ width: `${Math.min(100, (length / limits.max) * 100)}%` }}
        />
      </span>
      <span className={cn("shrink-0 font-medium tabular-nums", style.text)}>
        {length} / {limits.max} · {labels[status]}
      </span>
    </span>
  )
}
