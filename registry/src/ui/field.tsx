import { createContext, type ReactNode, useContext, useId } from "react"
import { FieldError } from "@/components/ui/field-error"
import { Label, LABEL_CLASS_NAME } from "@/components/ui/label"
import { cn } from "@/lib/utils"

interface FieldControl {
  describedBy?: string
  id: string
  invalid: boolean
  label: string
}

const FieldContext = createContext<FieldControl | null>(null)

/** Lets a control inside a Field pick up its id, label, hint, error and invalid state without prop drilling. */
export function useFieldControl(id: string | undefined) {
  const field = useContext(FieldContext)

  if (!field || (id !== undefined && id !== field.id)) {
    return { describedBy: undefined, id, invalid: undefined, label: undefined }
  }

  return {
    describedBy: field.describedBy,
    id: field.id,
    invalid: field.invalid || undefined,
    label: field.label,
  }
}

export function joinIds(...ids: (string | undefined)[]): string | undefined {
  const joined = ids.filter(Boolean).join(" ")

  return joined || undefined
}

export function FieldHint({
  children,
  id,
}: {
  children: ReactNode
  id?: string
}) {
  return (
    <p className="text-sm leading-snug text-ink-3" id={id}>
      {children}
    </p>
  )
}

function FieldLabelRow({
  children,
  badge,
}: {
  badge?: ReactNode
  children: ReactNode
}) {
  if (!badge) {
    return children
  }

  return (
    <span className="flex min-w-0 items-center gap-2">
      {children}
      {badge}
    </span>
  )
}

export interface FieldProps {
  /** Sits at the end of the label row: a counter, a link, a small action. */
  action?: ReactNode
  /** Sits right after the label: a small badge that tells where the value came from. */
  badge?: ReactNode
  children: ReactNode
  className?: string
  error?: string | null
  /** Marks a value filled in for the user (an assistant, an import) until they edit it; styled by `rc-theme.css`. */
  highlight?: boolean
  hint?: ReactNode
  /** Defaults to a generated id that a control inside without its own `id` picks up. */
  htmlFor?: string
  label: string
  optional?: boolean
  required?: boolean
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  action,
  badge,
  highlight = false,
  optional,
  required,
  children,
  className,
}: FieldProps) {
  const generatedId = useId()
  const id = htmlFor ?? generatedId
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined

  return (
    <FieldContext.Provider
      value={{
        describedBy: joinIds(errorId, hintId),
        id,
        invalid: Boolean(error),
        label,
      }}
    >
      <div
        className={cn("flex min-w-0 flex-col gap-2", className)}
        data-field-highlight={highlight || undefined}
      >
        <div className="flex min-h-5 items-end justify-between gap-3">
          <FieldLabelRow badge={badge}>
            <Label htmlFor={id} optional={optional} required={required}>
              {label}
            </Label>
          </FieldLabelRow>
          {action}
        </div>
        {children}
        {error || hint ? (
          <div className="flex flex-col gap-1">
            <FieldError id={errorId}>{error}</FieldError>
            {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
          </div>
        ) : null}
      </div>
    </FieldContext.Provider>
  )
}

export interface FieldGroupProps {
  badge?: ReactNode
  children: ReactNode
  className?: string
  highlight?: boolean
  hint?: ReactNode
  label: string
}

/** A titled group of inline controls (checkboxes, switches) that each carry their own label. */
export function FieldGroup({
  label,
  hint,
  badge,
  highlight = false,
  children,
  className,
}: FieldGroupProps) {
  const labelId = useId()
  const hintId = useId()

  return (
    <div
      aria-describedby={hint ? hintId : undefined}
      aria-labelledby={labelId}
      className={cn("flex min-w-0 flex-col gap-2", className)}
      data-field-highlight={highlight || undefined}
      role="group"
    >
      <div className="flex min-h-5 items-end">
        <FieldLabelRow badge={badge}>
          <span className={LABEL_CLASS_NAME} id={labelId}>
            {label}
          </span>
        </FieldLabelRow>
      </div>
      {children}
      {hint ? <FieldHint id={hintId}>{hint}</FieldHint> : null}
    </div>
  )
}
