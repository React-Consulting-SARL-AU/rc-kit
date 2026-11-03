import type { ButtonHTMLAttributes, Ref } from "react"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

export type ButtonVariant =
  | "primary"
  | "ink"
  | "secondary"
  | "ghost"
  | "danger"
  | "destructive"

export type ButtonSize = "sm" | "md" | "lg"

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-ink hover:bg-accent-deep disabled:bg-ink-4",
  ink: "bg-ink text-chalk hover:bg-night-2 disabled:bg-ink-4",
  secondary:
    "border border-line-strong bg-surface text-ink hover:bg-paper disabled:border-line disabled:text-ink-3",
  ghost: "text-ink-2 hover:bg-ink/5 hover:text-ink disabled:text-ink-3",
  danger:
    "border border-line bg-surface text-danger hover:border-danger hover:bg-danger-soft disabled:border-line disabled:text-ink-3",
  destructive: "bg-danger text-chalk hover:bg-danger/90 disabled:bg-ink-4",
}

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-9 gap-1.5 px-3 text-sm pointer-coarse:min-h-11",
  md: "min-h-10 gap-2 px-4 text-sm",
  lg: "min-h-12 gap-2.5 px-6 text-base",
}

export interface ButtonLook {
  className?: string
  size?: ButtonSize
  variant?: ButtonVariant
}

export function buttonClassName({
  variant = "secondary",
  size = "md",
  className,
}: ButtonLook = {}): string {
  return cn(
    "inline-flex select-none items-center justify-center rounded-md font-medium leading-none whitespace-nowrap",
    "transition-[background-color,color,border-color,transform] duration-200 ease-out-expo",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    "active:translate-y-px disabled:cursor-not-allowed disabled:active:translate-y-0",
    VARIANTS[variant],
    SIZES[size],
    className
  )
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean
  ref?: Ref<HTMLButtonElement>
  size?: ButtonSize
  variant?: ButtonVariant
}

export function Button({
  className,
  variant = "secondary",
  size = "md",
  type = "button",
  loading = false,
  disabled = false,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      aria-busy={loading || undefined}
      className={buttonClassName({
        className: cn(loading && "disabled:cursor-progress", className),
        size,
        variant,
      })}
      disabled={disabled || loading}
      type={type}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  )
}
