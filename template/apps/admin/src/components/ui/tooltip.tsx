import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip"
import type { ReactElement, ReactNode } from "react"

export type TooltipSide = "top" | "bottom" | "left" | "right"

export interface TooltipProps {
  children: ReactElement<Record<string, unknown>>
  disabled?: boolean
  label: string
  /** False when the trigger already speaks for itself and the bubble only adds detail. */
  nameTrigger?: boolean
  side?: TooltipSide
}

export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <BaseTooltip.Provider closeDelay={0} delay={350}>
      {children}
    </BaseTooltip.Provider>
  )
}

/** Screen readers ignore the bubble, so the label also becomes the trigger's aria-label. */
export function Tooltip({
  label,
  side = "top",
  disabled = false,
  nameTrigger = true,
  children,
}: TooltipProps) {
  return (
    <BaseTooltip.Root disabled={disabled}>
      <BaseTooltip.Trigger
        aria-label={nameTrigger ? label : undefined}
        render={children}
      />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          className="z-70"
          collisionPadding={8}
          side={side}
          sideOffset={6}
        >
          <BaseTooltip.Popup className="max-w-64 rounded-sm bg-ink px-2 py-1 text-xs font-medium leading-snug text-chalk shadow-md transition-[opacity,transform] duration-150 ease-out-expo data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 data-[starting-style]:data-[side=bottom]:-translate-y-0.5 data-[starting-style]:data-[side=top]:translate-y-0.5 motion-reduce:transition-none">
            {label}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}
