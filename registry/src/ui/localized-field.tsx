import {
  type ComponentType,
  createContext,
  type ReactNode,
  type Ref,
  useContext,
  useMemo,
  useState,
} from "react"
import { FieldHint, joinIds } from "@/components/ui/field"
import { FieldError } from "@/components/ui/field-error"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export type LocalizedValue<L extends string = string> = Record<L, string>

export interface LocalizedAssistantProps<L extends string = string> {
  id: string
  label: string
  locale: L
  multiline: boolean
  onChange: (value: LocalizedValue<L>) => void
  value: LocalizedValue<L>
}

/** Helpers offered under every localized field (writing, translating); the project provides them. */
export const LocalizedAssistantContext =
  createContext<ComponentType<LocalizedAssistantProps> | null>(null)

export function emptyLocalized<L extends string>(
  locales: readonly L[]
): LocalizedValue<L> {
  return Object.fromEntries(
    locales.map((locale) => [locale, ""])
  ) as LocalizedValue<L>
}

/** Reads a stored JSON value, keeping only the strings of known locales. */
export function localizedFrom<L extends string>(
  value: unknown,
  locales: readonly L[]
): LocalizedValue<L> {
  const record =
    value && typeof value === "object"
      ? (value as Partial<Record<string, unknown>>)
      : {}

  return Object.fromEntries(
    locales.map((locale) => {
      const text = record[locale]

      return [locale, typeof text === "string" ? text : ""]
    })
  ) as LocalizedValue<L>
}

function useLanguageNames(): (code: string) => string {
  const { locale } = useUiLabels()

  return useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "language" })

    return (code: string) => {
      const name = names.of(code) ?? code

      return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
    }
  }, [locale])
}

export function LocalizedLanguageTabs<L extends string>({
  label,
  locales,
  locale,
  onSelect,
  value,
}: {
  label: string
  locale: L
  locales: readonly L[]
  onSelect: (locale: L) => void
  value: LocalizedValue<L>
}) {
  const labels = useUiLabels()
  const languageName = useLanguageNames()
  const anyWritten = locales.some((option) => value[option].trim())

  return (
    <fieldset className="flex shrink-0 gap-0.5 rounded-md border border-line bg-paper p-0.5">
      <legend className="sr-only">
        {labels.languages} · {label}
      </legend>
      {locales.map((option) => {
        const active = locale === option
        const missing = anyWritten && !value[option].trim()

        return (
          <button
            aria-label={
              missing
                ? labels.untranslated(languageName(option))
                : languageName(option)
            }
            aria-pressed={active}
            className={cn(
              "relative grid min-h-10 min-w-10 place-items-center rounded-sm px-2 text-xs font-semibold uppercase leading-none sm:min-h-7 sm:min-w-9",
              "transition-colors duration-200 ease-out-expo focus-visible:outline-2 focus-visible:outline-accent",
              active
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-3 hover:text-ink"
            )}
            key={option}
            onClick={() => onSelect(option)}
            type="button"
          >
            {option}
            {missing ? (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 size-1.5 rounded-full bg-warn"
              />
            ) : null}
          </button>
        )
      })}
    </fieldset>
  )
}

export interface LocalizedFieldProps<L extends string> {
  error?: string | null
  hint?: ReactNode
  id: string
  /** Follows the active language: the input or textarea being edited. */
  inputRef?: Ref<HTMLInputElement | HTMLTextAreaElement>
  label: string
  /** The first one is the reference language: required, edited first, the fallback shown as placeholder. */
  locales: readonly L[]
  multiline?: boolean
  onChange: (value: LocalizedValue<L>) => void
  onLocaleChange?: (locale: L) => void
  optional?: boolean
  required?: boolean
  rows?: number
  value: LocalizedValue<L>
}

/** One text in several languages: the reference language first, the others behind a tab. */
export function LocalizedField<L extends string>({
  id,
  label,
  locales,
  value,
  onChange,
  multiline = false,
  rows = 3,
  error,
  hint,
  inputRef,
  onLocaleChange,
  optional,
  required,
}: LocalizedFieldProps<L>) {
  const labels = useUiLabels()
  const Assistant = useContext(LocalizedAssistantContext)
  const reference = locales[0]
  const [locale, setLocale] = useState<L | undefined>(reference)

  if (!(reference && locale)) {
    return null
  }

  const selectLocale = (next: L) => {
    setLocale(next)
    onLocaleChange?.(next)
  }

  const inputId = `${id}-${locale}`
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const missingId = `${id}-missing`
  const missing = locale !== reference && !value[locale].trim()
  const fallback = locales.find(
    (option) => option !== locale && value[option].trim()
  )
  const common = {
    "aria-describedby": joinIds(
      errorId,
      hintId,
      missing ? missingId : undefined
    ),
    "aria-invalid": error && locale === reference ? true : undefined,
    id: inputId,
    onChange: (event: { target: { value: string } }) =>
      onChange({ ...value, [locale]: event.target.value }),
    placeholder: fallback ? value[fallback] : undefined,
    value: value[locale],
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <Label
          className="min-w-0"
          htmlFor={inputId}
          optional={optional}
          required={required}
        >
          {label}
        </Label>
        <LocalizedLanguageTabs
          label={label}
          locale={locale}
          locales={locales}
          onSelect={selectLocale}
          value={value}
        />
      </div>
      {multiline ? (
        <Textarea
          ref={inputRef as Ref<HTMLTextAreaElement>}
          rows={rows}
          {...common}
        />
      ) : (
        <Input ref={inputRef as Ref<HTMLInputElement>} {...common} />
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
          <FieldError id={errorId}>{error}</FieldError>
          {missing ? (
            <FieldHint id={missingId}>{labels.missingTranslation}</FieldHint>
          ) : null}
          {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
        </div>
        {Assistant ? (
          <Assistant
            id={id}
            label={label}
            locale={locale}
            multiline={multiline}
            onChange={onChange as (value: LocalizedValue) => void}
            value={value}
          />
        ) : null}
      </div>
    </div>
  )
}
