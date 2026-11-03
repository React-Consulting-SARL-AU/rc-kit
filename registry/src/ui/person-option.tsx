import { UserRound } from "lucide-react"
import { Avatar } from "@/components/ui/avatar"
import type { SelectOption } from "@/components/ui/select"

export interface OptionPerson {
  color?: string
  id: string
  image?: string | null
  name: string
}

/** A person in a `Select` or `SearchSelect`: their avatar, their name, an optional hint. */
export function personOption(
  person: OptionPerson,
  hint?: string
): SelectOption {
  return {
    hint,
    icon: (
      <Avatar
        color={person.color}
        image={person.image}
        name={person.name}
        size="xs"
      />
    ),
    label: person.name,
    value: person.id,
  }
}

export function nobodyOption(label: string): SelectOption {
  return {
    icon: (
      <span className="grid size-6 place-items-center rounded-full border border-dashed border-line-strong text-ink-4">
        <UserRound className="size-3.5" />
      </span>
    ),
    label,
    value: "",
  }
}
