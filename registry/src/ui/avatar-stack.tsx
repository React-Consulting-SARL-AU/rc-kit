import { Avatar, type AvatarSize } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

export interface StackedPerson {
  id: string
  image?: string | null
  name: string
}

export function AvatarStack({
  people,
  max = 3,
  size = "xs",
  className,
}: {
  className?: string
  max?: number
  people: StackedPerson[]
  size?: AvatarSize
}) {
  const shown = people.slice(0, max)
  const hidden = people.length - shown.length

  return (
    <span
      aria-hidden="true"
      className={cn("flex shrink-0 -space-x-1.5", className)}
    >
      {shown.map((person) => (
        <Avatar
          className="ring-2 ring-surface"
          image={person.image}
          key={person.id}
          name={person.name}
          size={size}
        />
      ))}
      {hidden > 0 ? (
        <span className="z-0 grid size-6 place-items-center rounded-full bg-line text-xs font-medium text-ink-2 ring-2 ring-surface">
          +{hidden}
        </span>
      ) : null}
    </span>
  )
}
