import { Autocomplete } from "@base-ui/react/autocomplete"
import { ChevronDown } from "lucide-react"
import { type ReactNode, useMemo } from "react"
import { CONTROL_CLASS_NAME, useControlAria } from "@/components/ui/input"
import {
  SELECT_GROUP_LABEL_CLASS_NAME,
  SELECT_ITEM_CLASS_NAME,
  SELECT_POPUP_CLASS_NAME,
} from "@/components/ui/select"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface ComboboxGroup {
  label: string
  options: readonly string[]
}

interface SuggestionGroup {
  items: readonly string[]
  label: string
}

export interface ComboboxProps {
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-label"?: string
  className?: string
  disabled?: boolean
  /** Shown when nothing matches; free text stays valid anyway. */
  emptyLabel?: string
  icon?: ReactNode
  id?: string
  maxLength?: number
  name?: string
  onValueChange: (value: string) => void
  placeholder?: string
  required?: boolean
  suggestions: readonly string[] | readonly ComboboxGroup[]
  value: string
}

export function foldText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

function isGroupedSuggestions(
  suggestions: ComboboxProps["suggestions"]
): suggestions is readonly ComboboxGroup[] {
  const [first] = suggestions

  return typeof first === "object"
}

function HighlightedMatch({ text, query }: { text: string; query: string }) {
  const start = query ? foldText(text).indexOf(foldText(query)) : -1

  if (start < 0) {
    return <>{text}</>
  }

  const end = start + query.length

  return (
    <>
      {text.slice(0, start)}
      <mark className="bg-transparent font-semibold text-accent-deep">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  )
}

/** A text input with autocompletion: suggestions narrow while typing, accents ignored, any free text stays valid. */
export function Combobox({
  suggestions,
  value,
  onValueChange,
  placeholder,
  emptyLabel,
  icon,
  id,
  name,
  disabled,
  required,
  maxLength,
  className,
  "aria-label": ariaLabel,
  ...ariaProps
}: ComboboxProps) {
  const labels = useUiLabels()
  const aria = useControlAria({ id, ...ariaProps })
  const grouped = isGroupedSuggestions(suggestions)
  const query = value.trim()

  const groups = useMemo(
    (): SuggestionGroup[] =>
      isGroupedSuggestions(suggestions)
        ? suggestions.map((group) => ({
            items: group.options,
            label: group.label,
          }))
        : [{ items: suggestions, label: "" }],
    [suggestions]
  )

  const renderItem = (option: string) => (
    <Autocomplete.Item
      className={SELECT_ITEM_CLASS_NAME}
      key={option}
      value={option}
    >
      <span className="min-w-0 flex-1 truncate">
        <HighlightedMatch query={query} text={option} />
      </span>
    </Autocomplete.Item>
  )

  return (
    <Autocomplete.Root
      disabled={disabled}
      items={groups}
      locale={labels.locale}
      name={name}
      onValueChange={(next) => onValueChange(next)}
      openOnInputClick
      required={required}
      value={value}
    >
      <div className={cn("relative", className)}>
        {icon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 flex -translate-y-1/2 text-ink-4"
          >
            {icon}
          </span>
        ) : null}
        <Autocomplete.Input
          aria-label={ariaLabel}
          autoComplete="off"
          className={cn(
            CONTROL_CLASS_NAME,
            "pr-10 placeholder:text-ink-3",
            icon ? "pl-9" : "pl-3"
          )}
          maxLength={maxLength}
          placeholder={placeholder}
          spellCheck={false}
          {...aria}
        />
        <Autocomplete.Trigger
          aria-label={labels.showSuggestions}
          className="group/trigger absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-sm text-ink-3 hover:bg-ink/5 hover:text-ink"
        >
          <ChevronDown
            aria-hidden="true"
            className="size-4 transition-transform duration-200 group-data-[popup-open]/trigger:rotate-180"
          />
        </Autocomplete.Trigger>
      </div>
      <Autocomplete.Portal>
        <Autocomplete.Positioner
          align="start"
          className="z-70 outline-none"
          collisionPadding={12}
          sideOffset={6}
        >
          <Autocomplete.Popup className={SELECT_POPUP_CLASS_NAME}>
            {emptyLabel ? (
              <Autocomplete.Empty className="px-3 py-3 text-sm text-ink-3 empty:hidden">
                {emptyLabel}
              </Autocomplete.Empty>
            ) : null}
            <Autocomplete.List className="overflow-y-auto overscroll-contain py-1 empty:hidden">
              {(group: SuggestionGroup) => (
                <Autocomplete.Group items={group.items} key={group.label}>
                  {grouped ? (
                    <Autocomplete.GroupLabel
                      className={SELECT_GROUP_LABEL_CLASS_NAME}
                    >
                      {group.label}
                    </Autocomplete.GroupLabel>
                  ) : null}
                  <Autocomplete.Collection>
                    {(option: string) => renderItem(option)}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
