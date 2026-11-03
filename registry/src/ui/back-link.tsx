import { useRender } from "@base-ui/react/use-render"
import { ArrowLeft } from "lucide-react"
import type { ReactElement } from "react"
import { cn } from "@/lib/utils"

/** Back to the parent list, above a detail header; pass the router link as `render`. */
export function BackLink({
  label,
  render,
  className,
}: {
  className?: string
  label: string
  /** `<Link to="/customers" />`, or `<a href="…" />`. */
  render: ReactElement
}) {
  return useRender({
    defaultTagName: "a",
    props: {
      children: (
        <>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {label}
        </>
      ),
      className: cn(
        "reveal mb-4 inline-flex min-h-10 items-center gap-2 rounded-sm text-sm font-medium text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent",
        className
      ),
    },
    render,
  })
}
