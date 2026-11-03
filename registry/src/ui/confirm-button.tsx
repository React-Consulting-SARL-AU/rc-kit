import { Check, type LucideIcon } from "lucide-react"
import { type ReactNode, useEffect, useState } from "react"
import { Button, type ButtonProps } from "@/components/ui/button"
import { iconButtonSizeClassName } from "@/components/ui/icon-button"
import { Tooltip } from "@/components/ui/tooltip"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

const CONFIRM_WINDOW_MS = 4000

interface ConfirmButtonBaseProps extends Omit<
  ButtonProps,
  "aria-label" | "children" | "onClick"
> {
  confirmLabel?: string
  /** What the second tap will do, shown while the button waits for it. */
  description?: string
  onConfirm: () => void
}

export type ConfirmButtonProps = ConfirmButtonBaseProps &
  (
    | { children: ReactNode; icon?: never; label?: never }
    | { children?: never; icon: LucideIcon; label: string }
  )

/** A destructive action asks for a second tap instead of a browser dialog. */
export function ConfirmButton({
  onConfirm,
  confirmLabel,
  description,
  children,
  icon: Icon,
  label,
  className,
  size = "md",
  variant = "danger",
  ...props
}: ConfirmButtonProps) {
  const labels = useUiLabels()
  const [armed, setArmed] = useState(false)
  const confirmText = confirmLabel ?? labels.confirm
  const announced = description ? `${confirmText}. ${description}` : confirmText

  useEffect(() => {
    if (!armed) {
      return
    }

    const timer = setTimeout(() => setArmed(false), CONFIRM_WINDOW_MS)

    return () => clearTimeout(timer)
  }, [armed])

  const iconOnly = Icon !== undefined && label !== undefined

  let content: ReactNode = children ?? null

  if (iconOnly) {
    content = armed ? (
      <Check aria-hidden="true" className="size-4" />
    ) : (
      <Icon aria-hidden="true" className="size-4" />
    )
  } else if (armed) {
    content = confirmText
  }

  const button = (
    <Button
      {...props}
      className={cn(
        iconOnly && iconButtonSizeClassName(size === "sm" ? "sm" : "md"),
        className
      )}
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else {
          setArmed(true)
        }
      }}
      size={size}
      variant={armed ? "destructive" : variant}
    >
      {content}
    </Button>
  )

  const status = (
    <span className="sr-only" role="status">
      {armed ? announced : ""}
    </span>
  )

  if (iconOnly) {
    return (
      <>
        <Tooltip label={armed ? announced : label}>{button}</Tooltip>
        {status}
      </>
    )
  }

  if (!description) {
    return (
      <>
        {button}
        {status}
      </>
    )
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {button}
      {armed ? (
        <span aria-hidden="true" className="text-sm text-ink-2">
          {description}
        </span>
      ) : null}
      {status}
    </span>
  )
}
