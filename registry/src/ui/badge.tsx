import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type BadgeTone =
  | "neutral"
  | "ink"
  | "accent"
  | "success"
  | "warn"
  | "danger"

const TONES: Record<BadgeTone, string> = {
  neutral: "border-line text-ink-2",
  ink: "border-transparent bg-ink text-chalk",
  accent: "border-transparent bg-accent-soft text-accent-deep",
  success: "border-transparent bg-success-soft text-success",
  warn: "border-transparent bg-warn-soft text-warn",
  danger: "border-transparent bg-danger-soft text-danger",
}

export interface BadgeProps {
  children: ReactNode
  className?: string
  tone?: BadgeTone
}

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border px-1.5 text-xs font-medium leading-none",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  )
}
