import { Tabs as BaseTabs } from "@base-ui/react/tabs"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export interface TabItem<Value extends string> {
  count?: number
  label: string
  panel: ReactNode
  value: Value
}

/** Panels of one page switched in place; for sub-pages with their own URL, use `SectionTabs`. */
export function Tabs<Value extends string>({
  items,
  value,
  onValueChange,
  defaultValue,
  label,
  keepMounted = false,
  className,
}: {
  className?: string
  defaultValue?: Value
  items: readonly TabItem<Value>[]
  /** Keeps hidden panels in the DOM, so their fields stay registered and submitted (one tab per language). */
  keepMounted?: boolean
  label: string
  onValueChange?: (value: Value) => void
  value?: Value
}) {
  return (
    <BaseTabs.Root
      className={cn("flex min-w-0 flex-col gap-4", className)}
      defaultValue={defaultValue ?? items[0]?.value}
      onValueChange={(next) => onValueChange?.(next as Value)}
      value={value}
    >
      <BaseTabs.List
        aria-label={label}
        className="relative flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]"
      >
        {items.map((item) => (
          <BaseTabs.Tab
            className="flex min-h-10 shrink-0 items-center gap-2 px-3 text-sm font-medium text-ink-3 transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent data-[active]:text-ink pointer-coarse:min-h-11"
            key={item.value}
            value={item.value}
          >
            {item.label}
            {item.count ? (
              <span className="min-w-5 rounded-full bg-accent-soft px-1.5 text-center text-xs tabular-nums leading-5 text-accent-deep">
                {item.count}
              </span>
            ) : null}
          </BaseTabs.Tab>
        ))}
        <BaseTabs.Indicator className="absolute bottom-0 left-(--active-tab-left) h-0.5 w-(--active-tab-width) bg-accent transition-[left,width] duration-200 ease-out-expo" />
      </BaseTabs.List>
      {items.map((item) => (
        <BaseTabs.Panel
          className="min-w-0 outline-none"
          keepMounted={keepMounted}
          key={item.value}
          value={item.value}
        >
          {item.panel}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  )
}
