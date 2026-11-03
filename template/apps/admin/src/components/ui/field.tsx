import { createContext, type ReactNode, useContext } from "react"
import { FieldError } from "@/components/ui/field-error"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

interface FieldControl {
  describedBy?: string
  id: string
  invalid: boolean
}

const FieldContext = createContext<FieldControl | null>(null)

/** Lets a control inside a Field pick up its hint, error and invalid state without prop drilling. */
export function useFieldControl(id: string | undefined) {
  const field = useContext(FieldContext)

  if (!(field && id === field.id)) {
    return { describedBy: undefined, invalid: undefined }
  }

  return {
    describedBy: field.describedBy,
    invalid: field.invalid || undefined,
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

export interface FieldProps {
  /** Sits at the end of the label row: a counter, a link, a small action. */
  action?: ReactNode
  children: ReactNode
  className?: string
  error?: string | null
  hint?: ReactNode
  htmlFor: string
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
  optional,
  required,
  children,
  className,
}: FieldProps) {
  const hintId = hint ? `${htmlFor}-hint` : undefined
  const errorId = error ? `${htmlFor}-error` : undefined

  return (
    <FieldContext.Provider
      value={{
        describedBy: joinIds(errorId, hintId),
        id: htmlFor,
        invalid: Boolean(error),
      }}
    >
      <div className={cn("flex min-w-0 flex-col gap-2", className)}>
        <div className="flex min-h-5 items-end justify-between gap-3">
          <Label htmlFor={htmlFor} optional={optional} required={required}>
            {label}
          </Label>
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
