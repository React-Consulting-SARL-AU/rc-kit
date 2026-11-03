import type { ReactNode } from "react"
import { useUiLabels } from "@/lib/ui-labels"

/** Announces a loading region once; the skeletons inside stay hidden from assistive tech. */
export function Pending({
  children,
  label,
  className,
}: {
  children: ReactNode
  className?: string
  label?: string
}) {
  const labels = useUiLabels()

  return (
    <div aria-busy="true" className={className} role="status">
      <span className="sr-only">{label ?? labels.loading}</span>
      {children}
    </div>
  )
}
