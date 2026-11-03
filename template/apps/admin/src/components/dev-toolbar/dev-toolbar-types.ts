import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

/** A project-specific tab: account switching, simulated inbound messages, a job runner. */
export interface DevToolbarExtension {
  count?: number
  icon: LucideIcon
  id: string
  label: string
  panel: ReactNode
}
