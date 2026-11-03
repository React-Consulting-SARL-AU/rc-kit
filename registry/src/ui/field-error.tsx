import { CircleAlert } from "lucide-react"

export function FieldError({
  children,
  id,
}: {
  children?: string | null
  id?: string
}) {
  if (!children) {
    return null
  }

  return (
    <p
      className="flex items-start gap-1.5 text-sm font-medium leading-snug text-danger"
      id={id}
      role="alert"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      {children}
    </p>
  )
}
