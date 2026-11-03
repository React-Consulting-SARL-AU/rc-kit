import { Switch as BaseSwitch } from "@base-ui/react/switch"
import { type ReactNode, useId } from "react"
import {
  CHOICE_HINT_CLASS_NAME,
  CHOICE_ROW_CLASS_NAME,
  CHOICE_TEXT_CLASS_NAME,
} from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

export interface SwitchProps {
  checked?: boolean
  className?: string
  /** Leaves the switch uncontrolled, as in a form read on submit. */
  defaultChecked?: boolean
  disabled?: boolean
  hint?: ReactNode
  id?: string
  label: ReactNode
  /** Submitted as "on" when checked, like a checkbox. */
  name?: string
  onCheckedChange?: (checked: boolean) => void
  /** `night` sits on a dark surface such as the dev toolbar. */
  tone?: "paper" | "night"
}

/** An on/off setting: the label reads on the left, the toggle sits on its first line at the right. */
export function Switch({
  id,
  label,
  hint,
  checked,
  defaultChecked,
  disabled,
  name,
  onCheckedChange,
  className,
  tone = "paper",
}: SwitchProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const hintId = hint ? `${controlId}-hint` : undefined
  const night = tone === "night"

  return (
    <label
      className={cn(CHOICE_ROW_CLASS_NAME, "justify-between gap-4", className)}
      data-inline-control=""
      htmlFor={controlId}
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={cn(CHOICE_TEXT_CLASS_NAME, night && "text-chalk")}>
          {label}
        </span>
        {hint ? (
          <span
            className={cn(CHOICE_HINT_CLASS_NAME, night && "text-chalk-2")}
            id={hintId}
          >
            {hint}
          </span>
        ) : null}
      </span>
      <span className="flex h-6 shrink-0 items-center">
        <BaseSwitch.Root
          aria-describedby={hintId}
          checked={checked}
          className={cn(
            "flex h-6 w-11 items-center rounded-full border-2 border-transparent p-0.5",
            night ? "bg-night-line" : "bg-line-strong",
            "transition-[background-color] duration-200 ease-out-expo",
            "data-[checked]:bg-accent",
            "focus-visible:outline-2 focus-visible:outline-offset-2",
            night
              ? "focus-visible:outline-chalk"
              : "focus-visible:outline-accent"
          )}
          defaultChecked={defaultChecked}
          disabled={disabled}
          id={controlId}
          name={name}
          onCheckedChange={(next) => onCheckedChange?.(next)}
        >
          <BaseSwitch.Thumb className="size-4 rounded-full bg-surface shadow-sm transition-transform duration-200 ease-out-expo data-[checked]:translate-x-5" />
        </BaseSwitch.Root>
      </span>
    </label>
  )
}
