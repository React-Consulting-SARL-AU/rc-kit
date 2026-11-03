import { Check } from "lucide-react"
import { useId } from "react"
import { LABEL_CLASS_NAME } from "@/components/ui/label"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface Swatch {
  /** Any CSS colour: a hex value or a `var(--color-…)` token. */
  color: string
  name: string
}

function sameColor(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

/** A colour from a curated palette the project defines; pick swatches that keep light text readable. */
export function SwatchPicker({
  label,
  swatches,
  value,
  onChange,
  hideLabel = false,
  keepCurrent = false,
  className,
}: {
  className?: string
  hideLabel?: boolean
  /** Shows a stored colour that is no longer in the palette as its own first swatch, so saving keeps it. */
  keepCurrent?: boolean
  label: string
  onChange: (color: string) => void
  swatches: readonly Swatch[]
  value: string
}) {
  const name = useId()
  const labels = useUiLabels()
  const stray =
    keepCurrent &&
    value !== "" &&
    !swatches.some((swatch) => sameColor(swatch.color, value))
  const shown = stray
    ? [{ color: value, name: labels.currentColor }, ...swatches]
    : swatches

  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className={hideLabel ? "sr-only" : cn(LABEL_CLASS_NAME, "mb-2")}>
        {label}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((swatch) => {
          const checked = sameColor(swatch.color, value)

          return (
            <label
              className={cn(
                "relative grid size-10 cursor-pointer place-items-center rounded-full border-2 transition-[border-color] duration-150",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                checked ? "border-ink" : "border-transparent hover:border-line"
              )}
              key={swatch.color}
            >
              <input
                checked={checked}
                className="sr-only"
                name={name}
                onChange={() => onChange(swatch.color)}
                type="radio"
                value={swatch.color}
              />
              <span className="sr-only">{swatch.name}</span>
              <span
                aria-hidden="true"
                className="grid size-7 place-items-center rounded-full text-chalk"
                style={{ backgroundColor: swatch.color }}
              >
                {checked ? <Check className="size-4" strokeWidth={3} /> : null}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
