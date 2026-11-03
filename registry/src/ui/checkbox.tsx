import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox"
import { Check, Minus } from "lucide-react"
import type { ReactNode } from "react"
import { joinIds } from "@/components/ui/field"
import { cn } from "@/lib/utils"

export const CHOICE_ROW_CLASS_NAME =
  "flex min-h-11 cursor-pointer items-start gap-3 py-2.5 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-55 has-data-[disabled]:cursor-not-allowed has-data-[disabled]:opacity-55"

export const CHOICE_TEXT_CLASS_NAME = "text-sm font-medium leading-6 text-ink"

export const CHOICE_HINT_CLASS_NAME = "text-sm leading-snug text-ink-3"

export interface CheckboxBoxProps {
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-label"?: string
  checked?: boolean
  className?: string
  defaultChecked?: boolean
  disabled?: boolean
  id?: string
  indeterminate?: boolean
  name?: string
  onCheckedChange?: (checked: boolean) => void
  required?: boolean
  value?: string
}

/** The bare box, for a table row or a custom layout; give it an `aria-label` when no label wraps it. */
export function CheckboxBox({
  className,
  onCheckedChange,
  indeterminate,
  ...props
}: CheckboxBoxProps) {
  return (
    <BaseCheckbox.Root
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-sm border-2 border-line-strong bg-surface text-transparent",
        "transition-[background-color,border-color,color] duration-150 ease-out-expo",
        "data-[checked]:border-accent data-[checked]:bg-accent data-[checked]:text-accent-ink",
        "data-[indeterminate]:border-accent data-[indeterminate]:bg-accent data-[indeterminate]:text-accent-ink",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "aria-invalid:border-danger",
        className
      )}
      indeterminate={indeterminate}
      onCheckedChange={(checked) => onCheckedChange?.(checked)}
      {...props}
    >
      <BaseCheckbox.Indicator keepMounted>
        {indeterminate ? (
          <Minus aria-hidden="true" className="size-3.5" strokeWidth={3.5} />
        ) : (
          <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} />
        )}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  )
}

export interface CheckboxProps extends Omit<CheckboxBoxProps, "aria-label"> {
  hint?: ReactNode
  label: ReactNode
}

/** A box centred on the first line of its label; the whole row toggles it. */
export function Checkbox({
  label,
  hint,
  className,
  id,
  "aria-describedby": describedBy,
  ...props
}: CheckboxProps) {
  const hintId = hint && id ? `${id}-hint` : undefined

  return (
    <label
      className={cn(CHOICE_ROW_CLASS_NAME, className)}
      data-inline-control=""
      htmlFor={id}
    >
      <span className="flex h-6 shrink-0 items-center">
        <CheckboxBox
          aria-describedby={joinIds(describedBy, hintId)}
          id={id}
          {...props}
        />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={CHOICE_TEXT_CLASS_NAME}>{label}</span>
        {hint ? (
          <span className={CHOICE_HINT_CLASS_NAME} id={hintId}>
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  )
}
