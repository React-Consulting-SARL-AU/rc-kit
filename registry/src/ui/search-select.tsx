import { Combobox } from "@base-ui/react/combobox"
import { Check, Search } from "lucide-react"
import { useMemo } from "react"
import { useControlAria } from "@/components/ui/input"
import {
  flattenOptions,
  isGrouped,
  OptionContent,
  SELECT_GROUP_LABEL_CLASS_NAME,
  SELECT_ITEM_CLASS_NAME,
  SELECT_POPUP_CLASS_NAME,
  SELECT_TRIGGER_CLASS_NAME,
  SelectChevron,
  type SelectControlProps,
  SelectedValue,
  type SelectOption,
  type SelectValue,
} from "@/components/ui/select"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

interface SearchGroup<V extends SelectValue> {
  items: SelectOption<V>[]
  label: string
}

/** A Select whose popup opens on a search field, for lists too long to scroll: countries, time zones. */
export function SearchSelect<V extends SelectValue>({
  options,
  value,
  onValueChange,
  placeholder,
  className,
  disabled,
  id,
  name,
  required,
  "aria-label": ariaLabel,
  ...ariaProps
}: SelectControlProps<V>) {
  const labels = useUiLabels()
  const aria = useControlAria({ id, ...ariaProps })
  const flat = flattenOptions(options)
  const selected = flat.find((option) => option.value === value) ?? null

  const items = useMemo(
    () =>
      isGrouped(options)
        ? options.map((group): SearchGroup<V> => ({
            items: [...group.options],
            label: group.label,
          }))
        : [...options],
    [options]
  )

  return (
    <Combobox.Root<SelectOption<V>>
      autoHighlight
      disabled={disabled}
      isItemEqualToValue={(item, current) => item.value === current.value}
      items={items}
      itemToStringLabel={(option) => option.label}
      itemToStringValue={(option) => String(option.value)}
      locale={labels.locale}
      name={name}
      onValueChange={(next) => {
        if (next) {
          onValueChange(next.value)
        }
      }}
      required={required}
      value={selected}
    >
      <Combobox.Trigger
        aria-label={ariaLabel}
        className={cn(SELECT_TRIGGER_CLASS_NAME, className)}
        {...aria}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <SelectedValue
            option={selected ?? undefined}
            placeholder={placeholder}
          />
        </span>
        <SelectChevron />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner
          align="start"
          className="z-70 outline-none"
          collisionPadding={12}
          sideOffset={6}
        >
          <Combobox.Popup
            aria-label={ariaLabel}
            className={SELECT_POPUP_CLASS_NAME}
          >
            <div className="relative shrink-0 border-b border-line">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4"
              />
              <Combobox.Input
                aria-label={labels.search}
                className="h-11 w-full bg-transparent pr-3 pl-9 text-base text-ink outline-none placeholder:text-ink-3 sm:text-sm"
                placeholder={labels.search}
              />
            </div>
            <Combobox.Empty className="px-3 py-4 text-sm text-ink-3 empty:hidden">
              {labels.searchEmpty}
            </Combobox.Empty>
            <Combobox.List className="overflow-y-auto overscroll-contain py-1 empty:hidden">
              {isGrouped(options)
                ? (group: SearchGroup<V>) => (
                    <Combobox.Group items={group.items} key={group.label}>
                      <Combobox.GroupLabel
                        className={SELECT_GROUP_LABEL_CLASS_NAME}
                      >
                        {group.label}
                      </Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(option: SelectOption<V>) => (
                          <SearchSelectItem
                            key={`${group.label}-${option.value}`}
                            option={option}
                          />
                        )}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )
                : (option: SelectOption<V>) => (
                    <SearchSelectItem key={option.value} option={option} />
                  )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function SearchSelectItem<V extends SelectValue>({
  option,
}: {
  option: SelectOption<V>
}) {
  return (
    <Combobox.Item
      className={SELECT_ITEM_CLASS_NAME}
      disabled={option.disabled}
      value={option}
    >
      <OptionContent option={option} />
      <Combobox.ItemIndicator className="shrink-0 text-accent">
        <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
      </Combobox.ItemIndicator>
    </Combobox.Item>
  )
}
