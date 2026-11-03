import { cn } from "@/lib/utils"

export type SkeletonTone = "light" | "dark"

export function Skeleton({
  className,
  tone = "light",
}: {
  className?: string
  tone?: SkeletonTone
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "shimmer block rounded-sm",
        tone === "dark"
          ? "bg-night-2 [--shimmer-color:var(--color-night-line)]"
          : "bg-ink/6",
        className
      )}
    />
  )
}

function placeholders(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `placeholder-${index}`)
}

const TEXT_WIDTHS = ["w-full", "w-11/12", "w-4/5", "w-2/3", "w-1/2"]

export function SkeletonText({
  lines = 3,
  className,
}: {
  className?: string
  lines?: number
}) {
  return (
    <span aria-hidden="true" className={cn("flex flex-col gap-2", className)}>
      {placeholders(lines).map((key, line) => (
        <Skeleton
          className={cn(
            "h-3.5",
            line === lines - 1 && lines > 1
              ? "w-1/2"
              : TEXT_WIDTHS[line % TEXT_WIDTHS.length]
          )}
          key={key}
        />
      ))}
    </span>
  )
}

export type SkeletonMedia = "avatar" | "icon" | "none"

/** Stand-in for a `divide-y` list of rows: optional square, two lines, a trailing meta. */
export function SkeletonRows({
  count = 3,
  media = "icon",
  bordered = false,
  className,
}: {
  bordered?: boolean
  className?: string
  count?: number
  media?: SkeletonMedia
}) {
  return (
    <ul
      aria-hidden="true"
      className={cn(
        "divide-y divide-line",
        bordered && "rounded-lg border border-line bg-surface",
        className
      )}
    >
      {placeholders(count).map((key) => (
        <li className="flex items-center gap-3 px-5 py-4 sm:px-6" key={key}>
          {media === "none" ? null : (
            <Skeleton
              className={cn(
                "size-10 shrink-0",
                media === "avatar" && "rounded-full"
              )}
            />
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-40 max-w-full" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </span>
          <Skeleton className="h-5 w-16 shrink-0 max-sm:hidden" />
        </li>
      ))}
    </ul>
  )
}

/** Stand-in for a row of `StatTile`s. */
export function SkeletonTiles({
  count = 4,
  className,
}: {
  className?: string
  count?: number
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}
    >
      {placeholders(count).map((key) => (
        <div
          className="flex min-h-32 flex-col justify-between rounded-lg border border-line bg-surface p-5"
          key={key}
        >
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-9 w-16" />
        </div>
      ))}
    </div>
  )
}

/** Stand-in for a `Card` with a header and a few rows. */
export function SkeletonCard({
  rows = 3,
  media = "none",
  className,
}: {
  className?: string
  media?: SkeletonMedia
  rows?: number
}) {
  return (
    <section
      aria-hidden="true"
      className={cn("rounded-lg border border-line bg-surface", className)}
    >
      <header className="flex flex-col gap-2 border-b border-line px-5 py-4 sm:px-6">
        <Skeleton className="h-5 w-44 max-w-full" />
      </header>
      <SkeletonRows count={rows} media={media} />
    </section>
  )
}

/** Stand-in for a grid of picture cards. */
export function SkeletonGrid({
  count = 6,
  className,
}: {
  className?: string
  count?: number
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3",
        className
      )}
    >
      {placeholders(count).map((key) => (
        <div
          className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface"
          key={key}
        >
          <Skeleton className="aspect-16/10 w-full rounded-none" />
          <span className="flex flex-col gap-2 p-5">
            <Skeleton className="h-5 w-40 max-w-full" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </span>
        </div>
      ))}
    </div>
  )
}

/** Stand-in for a `PageHeader`. */
export function SkeletonPageHeader({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("mb-8 flex flex-col gap-3", className)}
    >
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-9 w-72 max-w-full" />
      <Skeleton className="h-4 w-full max-w-md" />
    </div>
  )
}

/** Stand-in for a detail page body: a main column and a side column of cards, one entry per card with its row count. */
export function SkeletonDetailColumns({
  main = [4, 2],
  side = [2, 3],
  className,
}: {
  className?: string
  main?: number[]
  side?: number[]
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start",
        className
      )}
    >
      {[main, side].map((cards, column) => (
        <div
          className="flex flex-col gap-4 sm:gap-5"
          key={column === 0 ? "main" : "side"}
        >
          {placeholders(cards.length).map((key, card) => (
            <SkeletonCard key={key} rows={cards[card]} />
          ))}
        </div>
      ))}
    </div>
  )
}
