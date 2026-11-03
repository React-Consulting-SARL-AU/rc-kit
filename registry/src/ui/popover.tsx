import { Popover as BasePopover } from "@base-ui/react/popover"
import type { ReactElement, ReactNode } from "react"
import { cn } from "@/lib/utils"

export interface PopoverProps {
  align?: "start" | "center" | "end"
  children: ReactNode
  className?: string
  description?: string
  onOpenChange?: (open: boolean) => void
  open?: boolean
  side?: "top" | "bottom" | "left" | "right"
  title?: string
  trigger: ReactElement<Record<string, unknown>>
}

export function Popover({
  trigger,
  title,
  description,
  side = "bottom",
  align = "start",
  open,
  onOpenChange,
  className,
  children,
}: PopoverProps) {
  return (
    <BasePopover.Root onOpenChange={onOpenChange} open={open}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner
          align={align}
          className="z-60"
          collisionPadding={12}
          side={side}
          sideOffset={6}
        >
          <BasePopover.Popup
            className={cn(
              "w-[min(20rem,calc(100vw-1.5rem))] origin-(--transform-origin) rounded-lg border border-line bg-surface p-4 text-sm text-ink shadow-lg outline-none transition-[opacity,transform] duration-150 ease-out-expo data-[ending-style]:scale-98 data-[ending-style]:opacity-0 data-[starting-style]:scale-98 data-[starting-style]:opacity-0 motion-reduce:transition-none",
              className
            )}
          >
            {title ? (
              <BasePopover.Title className="mb-1 font-semibold text-ink">
                {title}
              </BasePopover.Title>
            ) : null}
            {description ? (
              <BasePopover.Description className="mb-3 text-ink-2">
                {description}
              </BasePopover.Description>
            ) : null}
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}

export const PopoverClose = BasePopover.Close
