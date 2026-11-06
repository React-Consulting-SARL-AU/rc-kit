import { Select as BaseSelect } from "@base-ui/react/select"
import { Check, ChevronDown } from "lucide-react"
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react"
import { useFieldControl } from "@/components/ui/field"
import { CONTROL_CLASS_NAME, useControlAria } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type SelectValue = string | number

export interface SelectOption<V extends SelectValue = string> {
  disabled?: boolean
  hint?: string
  /** A leading visual shown in the list and in the closed control: an avatar, a flag, an icon. */
  icon?: ReactNode
  label: string
  value: V
}

export interface SelectGroup<V extends SelectValue = string> {
  label: string
  options: readonly SelectOption<V>[]
}

export type SelectOptions<V extends SelectValue = string> =
  | readonly SelectOption<V>[]
  | readonly SelectGroup<V>[]

export interface SelectControlProps<V extends SelectValue> {
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-label"?: string
  className?: string
  disabled?: boolean
  id?: string
  name?: string
  onValueChange: (value: V) => void
  options: SelectOptions<V>
  placeholder?: string
  required?: boolean
  value: V | null | undefined
}

export interface SelectProps<V extends SelectValue> extends Omit<
  SelectControlProps<V>,
  "onValueChange" | "value"
> {
  /** Leaves the select uncontrolled, as in a form read on submit. */
  defaultValue?: V
  /** Submitted through a hidden input that also fires `input`, so a form's `onInput` sees the change. */
  name?: string
  onValueChange?: (value: V) => void
  value?: V | null
}

export const SELECT_TRIGGER_CLASS_NAME = cn(
  CONTROL_CLASS_NAME,
  "group/select relative flex cursor-pointer select-none items-center gap-2.5 pr-10 pl-3 text-left",
  "data-[popup-open]:border-accent",
  "data-[disabled]:cursor-not-allowed data-[disabled]:border-dashed data-[disabled]:bg-paper data-[disabled]:text-ink-3 data-[disabled]:hover:border-line"
)

export const SELECT_POPUP_CLASS_NAME =
  "flex max-h-[min(22rem,var(--available-height))] min-w-(--anchor-width) max-w-[min(26rem,var(--available-width))] origin-(--transform-origin) flex-col overflow-hidden rounded-md border border-line bg-surface shadow-lg outline-none transition-[opacity,transform] duration-150 ease-out-expo data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0 motion-reduce:transition-none"

export const SELECT_ITEM_CLASS_NAME = cn(
  "mx-1 flex min-h-10 cursor-pointer select-none items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm leading-snug text-ink outline-none",
  "data-[highlighted]:bg-accent-soft",
  "data-[selected]:font-medium",
  "data-[disabled]:cursor-not-allowed data-[disabled]:text-ink-3"
)

export const SHEET_POSITIONER_CLASS_NAME =
  "max-sm:!fixed max-sm:!inset-x-0 max-sm:!top-auto max-sm:!bottom-0 max-sm:!left-0 max-sm:!transform-none"

export const SHEET_POPUP_CLASS_NAME =
  "max-sm:max-h-[75dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:rounded-t-lg max-sm:border-0 max-sm:pb-safe max-sm:shadow-2xl max-sm:transition-[translate,opacity] max-sm:duration-300 max-sm:data-[ending-style]:translate-y-full max-sm:data-[starting-style]:translate-y-full"

export const SHEET_BACKDROP_CLASS_NAME =
  "fixed inset-0 z-70 bg-night/50 backdrop-blur-xs transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 sm:hidden"

export const SELECT_GROUP_LABEL_CLASS_NAME =
  "select-none px-3.5 pt-3 pb-1 text-xs font-medium text-ink-3"

export function isGrouped<V extends SelectValue>(
  options: SelectOptions<V>
): options is readonly SelectGroup<V>[] {
  const [first] = options

  return first !== undefined && "options" in first
}

export function flattenOptions<V extends SelectValue>(
  options: SelectOptions<V>
): readonly SelectOption<V>[] {
  return isGrouped(options)
    ? options.flatMap((group) => group.options)
    : options
}

export function OptionContent<V extends SelectValue>({
  option,
  compact = false,
}: {
  compact?: boolean
  option: SelectOption<V>
}) {
  return (
    <>
      {option.icon ? (
        <span aria-hidden="true" className="flex shrink-0 items-center">
          {option.icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{option.label}</span>
        {option.hint && !compact ? (
          <span className="truncate text-xs font-normal text-ink-3">
            {option.hint}
          </span>
        ) : null}
      </span>
    </>
  )
}

export function SelectChevron() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 grid w-10 place-items-center text-ink-3 group-data-[popup-open]/select:text-ink"
    >
      <ChevronDown className="size-4 transition-transform duration-200 ease-out-expo group-data-[popup-open]/select:rotate-180" />
    </span>
  )
}

export function SelectedValue<V extends SelectValue>({
  option,
  placeholder,
}: {
  option: SelectOption<V> | undefined
  placeholder?: string
}) {
  if (!option) {
    return <span className="truncate text-ink-3">{placeholder}</span>
  }

  return <OptionContent compact option={option} />
}

function useFormValue<V extends SelectValue>(
  value: V | null | undefined,
  defaultValue: V | undefined
) {
  const hiddenRef = useRef<HTMLInputElement>(null)
  const notifyForm = useRef(false)
  const [innerValue, setInnerValue] = useState(defaultValue)
  const current = value === undefined ? innerValue : value

  useEffect(() => {
    if (!notifyForm.current) {
      return
    }

    notifyForm.current = false
    hiddenRef.current?.dispatchEvent(new Event("input", { bubbles: true }))
    hiddenRef.current?.dispatchEvent(new Event("change", { bubbles: true }))
  }, [current])

  const change = (next: V) => {
    notifyForm.current = true
    setInnerValue(next)
  }

  return { change, current, hiddenRef }
}

/** A dropdown for a short list, a bottom sheet under the thumb on a phone; use SearchSelect when the list needs typing. */
export function Select<V extends SelectValue>({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  className,
  disabled,
  id,
  name,
  required,
  "aria-label": ariaLabel,
  ...ariaProps
}: SelectProps<V>) {
  const aria = useControlAria({ id, ...ariaProps })
  const field = useFieldControl(id)
  const { change, current, hiddenRef } = useFormValue(value, defaultValue)
  const flat = flattenOptions(options)
  const selected = flat.find((option) => option.value === current)
  const sheetTitle = ariaLabel ?? field.label

  return (
    <BaseSelect.Root<V>
      disabled={disabled}
      id={aria.id}
      items={flat}
      onValueChange={(next) => {
        if (next === null) {
          return
        }

        change(next)
        onValueChange?.(next)
      }}
      required={required}
      value={current ?? null}
    >
      <BaseSelect.Trigger
        aria-describedby={aria["aria-describedby"]}
        aria-invalid={aria["aria-invalid"]}
        aria-label={ariaLabel}
        className={cn(SELECT_TRIGGER_CLASS_NAME, className)}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <SelectedValue option={selected} placeholder={placeholder} />
        </span>
        <SelectChevron />
      </BaseSelect.Trigger>
      {name ? (
        <input
          name={name}
          ref={hiddenRef}
          type="hidden"
          value={current ?? ""}
        />
      ) : null}
      <BaseSelect.Portal>
        <BaseSelect.Backdrop className={SHEET_BACKDROP_CLASS_NAME} />
        <BaseSelect.Positioner
          align="start"
          alignItemWithTrigger={false}
          className={cn("z-70 outline-none", SHEET_POSITIONER_CLASS_NAME)}
          collisionPadding={12}
          sideOffset={6}
        >
          <BaseSelect.Popup
            className={cn(SELECT_POPUP_CLASS_NAME, SHEET_POPUP_CLASS_NAME)}
          >
            <span
              aria-hidden="true"
              className="mx-auto mt-2 mb-1 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden"
            />
            {sheetTitle ? (
              <p className="px-3.5 pt-2 pb-1 font-display text-lg font-semibold text-ink sm:hidden">
                {sheetTitle}
              </p>
            ) : null}
            <BaseSelect.List className="overflow-y-auto overscroll-contain py-1">
              {isGrouped(options)
                ? options.map((group, index) => (
                    <Fragment key={group.label}>
                      {index > 0 ? (
                        <BaseSelect.Separator className="mx-3 my-1 h-px bg-line" />
                      ) : null}
                      <BaseSelect.Group>
                        <BaseSelect.GroupLabel
                          className={SELECT_GROUP_LABEL_CLASS_NAME}
                        >
                          {group.label}
                        </BaseSelect.GroupLabel>
                        {group.options.map((option) => (
                          <SelectItem key={option.value} option={option} />
                        ))}
                      </BaseSelect.Group>
                    </Fragment>
                  ))
                : options.map((option) => (
                    <SelectItem key={option.value} option={option} />
                  ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}

function SelectItem<V extends SelectValue>({
  option,
}: {
  option: SelectOption<V>
}) {
  return (
    <BaseSelect.Item
      className={cn(SELECT_ITEM_CLASS_NAME, "max-sm:min-h-12")}
      disabled={option.disabled}
      label={option.label}
      value={option.value}
    >
      <OptionContent option={option} />
      <BaseSelect.ItemIndicator className="shrink-0 text-accent">
        <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  )
}
