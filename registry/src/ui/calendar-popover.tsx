import { Popover } from "@base-ui/react/popover"
import type { LucideIcon } from "lucide-react"
import { type ReactNode, useRef } from "react"
import { CALENDAR_ACTIVE_DAY_SELECTOR } from "@/components/ui/calendar"
import { CONTROL_CLASS_NAME, useControlAria } from "@/components/ui/input"
import {
  SHEET_BACKDROP_CLASS_NAME,
  SHEET_POPUP_CLASS_NAME,
  SHEET_POSITIONER_CLASS_NAME,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

export interface CalendarControlProps {
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-label"?: string
  className?: string
  disabled?: boolean
  id?: string
  placeholder?: string
}

export function CalendarPopover({
  "aria-label": ariaLabel,
  children,
  className,
  disabled,
  icon: Icon,
  id,
  onOpenChange,
  open,
  placeholder,
  summary,
  ...ariaProps
}: CalendarControlProps & {
  children: ReactNode
  icon: LucideIcon
  onOpenChange: (
    open: boolean,
    details: Popover.Root.ChangeEventDetails
  ) => void
  open: boolean
  summary: string | null
}) {
  const aria = useControlAria({ id, ...ariaProps })
  const popupRef = useRef<HTMLDivElement>(null)

  const shown = summary ?? placeholder

  return (
    <Popover.Root onOpenChange={onOpenChange} open={open}>
      <Popover.Trigger
        {...aria}
        aria-label={
          ariaLabel && summary ? `${ariaLabel} : ${summary}` : ariaLabel
        }
        className={cn(
          CONTROL_CLASS_NAME,
          "flex cursor-pointer items-center gap-2.5 px-3 text-left data-[popup-open]:border-accent",
          className
        )}
        disabled={disabled}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
        <span
          className={cn(
            "min-w-0 flex-1 truncate tabular-nums",
            !summary && "text-ink-3"
          )}
        >
          {shown}
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Backdrop className={SHEET_BACKDROP_CLASS_NAME} />
        <Popover.Positioner
          align="start"
          className={cn("z-70", SHEET_POSITIONER_CLASS_NAME)}
          collisionPadding={12}
          sideOffset={6}
        >
          <Popover.Popup
            className={cn(
              "w-[min(20rem,calc(100vw-1.5rem))] origin-(--transform-origin) overflow-y-auto rounded-lg border border-line bg-surface p-3 shadow-lg outline-none transition-[opacity,transform] duration-150 ease-out-expo data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0 motion-reduce:transition-none",
              SHEET_POPUP_CLASS_NAME
            )}
            initialFocus={() =>
              popupRef.current?.querySelector<HTMLElement>(
                CALENDAR_ACTIVE_DAY_SELECTOR
              ) ?? true
            }
            ref={popupRef}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
