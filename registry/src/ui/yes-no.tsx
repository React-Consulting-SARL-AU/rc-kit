import { Check, Minus } from "lucide-react"
import { useUiLabels } from "@/lib/ui-labels"

export function YesNo({ value }: { value: boolean }) {
  const labels = useUiLabels()

  return value ? (
    <span className="inline-flex items-center gap-1 text-success">
      <Check aria-hidden="true" className="size-4" />
      {labels.yes}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-ink-3">
      <Minus aria-hidden="true" className="size-4" />
      {labels.no}
    </span>
  )
}
