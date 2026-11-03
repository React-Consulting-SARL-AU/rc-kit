import {
  CircleAlert,
  CircleCheck,
  Info,
  type LucideIcon,
  TriangleAlert,
} from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type CalloutTone = "danger" | "success" | "warn" | "info"

const TONES: Record<
  CalloutTone,
  { box: string; icon: LucideIcon; iconClassName: string }
> = {
  danger: {
    box: "border-danger bg-danger-soft",
    icon: CircleAlert,
    iconClassName: "text-danger",
  },
  info: {
    box: "border-accent bg-accent-soft",
    icon: Info,
    iconClassName: "text-accent",
  },
  success: {
    box: "border-success bg-success-soft",
    icon: CircleCheck,
    iconClassName: "text-success",
  },
  warn: {
    box: "border-warn bg-warn-soft",
    icon: TriangleAlert,
    iconClassName: "text-warn",
  },
}

export interface CalloutProps {
  /** Sits under the text: a link or a small button that resolves the situation. */
  action?: ReactNode
  children?: ReactNode
  className?: string
  icon?: LucideIcon
  title: string
  tone?: CalloutTone
}

export function Callout({
  tone = "danger",
  title,
  icon,
  action,
  className,
  children,
}: CalloutProps) {
  const look = TONES[tone]
  const Icon = icon ?? look.icon

  return (
    <div
      className={cn(
        "reveal flex gap-3 rounded-md border-l-4 px-4 py-3 text-sm",
        look.box,
        className
      )}
      role={tone === "danger" ? "alert" : "status"}
    >
      <Icon
        aria-hidden="true"
        className={cn("mt-0.5 size-4 shrink-0", look.iconClassName)}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold leading-snug text-ink">{title}</p>
        {children ? (
          <div className="leading-snug text-ink-2">{children}</div>
        ) : null}
        {action ? (
          <div className="mt-1 flex flex-wrap gap-2">{action}</div>
        ) : null}
      </div>
    </div>
  )
}
