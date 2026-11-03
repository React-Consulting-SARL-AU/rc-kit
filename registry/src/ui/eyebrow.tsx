import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type EyebrowTone = "muted" | "strong" | "accent" | "chalk"

const TONES: Record<EyebrowTone, string> = {
  muted: "text-ink-3",
  strong: "text-ink-2",
  accent: "text-accent",
  chalk: "text-chalk-2",
}

export function Eyebrow({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode
  className?: string
  tone?: EyebrowTone
}) {
  return (
    <span
      className={cn(
        "text-xs font-semibold uppercase tracking-wider",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  )
}
