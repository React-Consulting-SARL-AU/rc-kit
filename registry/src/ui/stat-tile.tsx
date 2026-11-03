import { useRender } from "@base-ui/react/use-render"
import { ArrowUpRight, type LucideIcon } from "lucide-react"
import type { ReactElement, ReactNode } from "react"
import { Eyebrow } from "@/components/ui/eyebrow"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export interface StatTileProps {
  className?: string
  /** Dark surface: the one figure that matters most in a row. */
  emphasis?: boolean
  hint?: ReactNode
  icon?: LucideIcon
  label: string
  loading?: boolean
  /** Makes the tile a link: `<Link to="/bookings" />`, `<a href="…" />`. */
  render?: ReactElement
  /** `compact` for money grids and dense rows; `tall` for an overview. */
  size?: "compact" | "tall"
  value: ReactNode
}

const LOOKS = {
  compact: {
    body: "p-4 sm:p-5",
    row: "pt-1.5",
    skeleton: "h-8 w-14",
    value: "text-2xl leading-none sm:text-3xl",
  },
  tall: {
    body: "min-h-32 p-5",
    row: "mt-auto pt-6",
    skeleton: "h-10 w-16",
    value: "text-4xl leading-none sm:text-5xl",
  },
} as const

const TONES = {
  dark: {
    arrow: "text-chalk-2 group-hover:text-chalk",
    eyebrow: "chalk",
    hint: "text-chalk-2",
    hover: "hover:bg-night-2",
    surface: "border-night bg-night text-chalk",
  },
  light: {
    arrow: "text-ink-4 group-hover:text-ink",
    eyebrow: "muted",
    hint: "text-ink-3",
    hover: "hover:border-line-strong",
    surface: "border-line bg-surface text-ink",
  },
} as const

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  emphasis = false,
  loading = false,
  size = "tall",
  render,
  className,
}: StatTileProps) {
  const look = LOOKS[size]
  const tone = TONES[emphasis ? "dark" : "light"]

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <Eyebrow tone={tone.eyebrow}>{label}</Eyebrow>
        {Icon ? (
          <Icon aria-hidden="true" className="size-4 shrink-0 text-accent" />
        ) : null}
      </div>
      <div className={cn("flex items-end justify-between gap-3", look.row)}>
        {loading ? (
          <Skeleton
            className={look.skeleton}
            tone={emphasis ? "dark" : "light"}
          />
        ) : (
          <span
            className={cn(
              "font-display font-semibold tabular-nums tracking-tight",
              look.value
            )}
          >
            {value}
          </span>
        )}
        {render ? (
          <ArrowUpRight
            aria-hidden="true"
            className={cn(
              "size-5 shrink-0 transition-[color,transform] duration-200 ease-out-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
              tone.arrow
            )}
          />
        ) : null}
      </div>
      {hint ? (
        <div className={cn("mt-2 text-sm", tone.hint)}>{hint}</div>
      ) : null}
    </>
  )

  return useRender({
    defaultTagName: "div",
    props: {
      children: body,
      className: cn(
        "group flex flex-col rounded-lg border transition-colors duration-200 ease-out-expo",
        look.body,
        tone.surface,
        render && tone.hover,
        render &&
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        className
      ),
      "data-tone": emphasis ? "dark" : undefined,
    },
    render,
  })
}
