import { useEffect, useState } from "react"
import { Input, type InputProps } from "@/components/ui/input"

const AMOUNT_RE = /^\d+(?:[.,]\d{0,2})?$/

/** A typed amount in cents, or null when it is empty, negative or has more than two decimals. */
export function parseCents(value: string): number | null {
  const trimmed = value.trim().replaceAll(" ", "").replaceAll(" ", "")

  if (!AMOUNT_RE.test(trimmed)) {
    return null
  }

  return Math.round(Number(trimmed.replace(",", ".")) * 100)
}

export function unitsFromCents(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}

function shown(cents: number | null): string {
  return cents === null ? "" : unitsFromCents(cents)
}

export interface MoneyInputProps extends Omit<
  InputProps,
  "inputMode" | "onChange" | "type" | "value"
> {
  /** Null while the box is empty or holds something that is not an amount. */
  cents: number | null
  onCentsChange: (cents: number | null) => void
}

/** An amount typed in units (« 12,50 ») and handed over in cents; the unit shows inside the box. */
export function MoneyInput({
  cents,
  onCentsChange,
  unit = "€",
  ...props
}: MoneyInputProps) {
  const [draft, setDraft] = useState(() => shown(cents))

  useEffect(() => {
    setDraft((typed) => (parseCents(typed) === cents ? typed : shown(cents)))
  }, [cents])

  return (
    <Input
      autoComplete="off"
      inputMode="decimal"
      onChange={(event) => {
        setDraft(event.target.value)
        onCentsChange(parseCents(event.target.value))
      }}
      type="text"
      unit={unit}
      value={draft}
      {...props}
    />
  )
}
