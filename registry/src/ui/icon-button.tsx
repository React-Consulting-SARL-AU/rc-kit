import type { LucideIcon } from "lucide-react"
import type { ButtonHTMLAttributes, Ref } from "react"
import { type ButtonVariant, buttonClassName } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, type TooltipSide } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type IconButtonSize = "sm" | "md"

const SIZES: Record<IconButtonSize, string> = {
  sm: "size-9 min-h-9 px-0 pointer-coarse:size-11",
  md: "size-10 px-0",
}

export function iconButtonSizeClassName(size: IconButtonSize): string {
  return cn(SIZES[size], "shrink-0")
}

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "children" | "title"
> {
  icon: LucideIcon
  label: string
  loading?: boolean
  ref?: Ref<HTMLButtonElement>
  size?: IconButtonSize
  tooltipSide?: TooltipSide
  variant?: ButtonVariant
}

/** A button whose only content is an icon: the label is required and shows as a tooltip. */
export function IconButton({
  icon: Icon,
  label,
  loading = false,
  disabled = false,
  size = "sm",
  variant = "ghost",
  tooltipSide,
  type = "button",
  className,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip label={label} side={tooltipSide}>
      <button
        aria-busy={loading || undefined}
        className={buttonClassName({
          className: cn(
            iconButtonSizeClassName(size),
            loading && "disabled:cursor-progress",
            className
          ),
          variant,
        })}
        disabled={disabled || loading}
        type={type}
        {...props}
      >
        {loading ? <Spinner /> : <Icon aria-hidden="true" className="size-4" />}
      </button>
    </Tooltip>
  )
}
