import { cn } from "@/lib/utils"

export type ProgressTone = "accent" | "ink" | "success" | "warn" | "danger"

const TONES: Record<ProgressTone, string> = {
  accent: "bg-accent",
  ink: "bg-ink",
  success: "bg-success",
  warn: "bg-warn",
  danger: "bg-danger",
}

/** How far something has gone: a payment, an upload, a budget. */
export function ProgressBar({
  value,
  max = 100,
  label,
  valueText,
  tone = "accent",
  size = "md",
  className,
}: {
  className?: string
  label: string
  max?: number
  size?: "sm" | "md"
  tone?: ProgressTone
  value: number
  /** What a screen reader hears instead of a bare percentage: "120 € sur 300 €". */
  valueText?: string
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0

  return (
    <div
      aria-label={label}
      aria-valuemax={max}
      aria-valuemin={0}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      aria-valuetext={valueText}
      className={cn(
        "w-full overflow-hidden rounded-full bg-ink/8",
        size === "sm" ? "h-1" : "h-2",
        className
      )}
      role="progressbar"
    >
      <div
        className={cn(
          "h-full origin-left rounded-full transition-transform duration-500 ease-out-expo",
          TONES[tone]
        )}
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  )
}
