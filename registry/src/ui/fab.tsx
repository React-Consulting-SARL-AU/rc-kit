import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export interface FabProps {
  className?: string
  icon: LucideIcon
  label: string
  onClick: () => void
}

/** The page's main action under the thumb on a phone; hidden from `lg` up, where the header shows it. */
export function Fab({ icon: Icon, label, onClick, className }: FabProps) {
  return (
    <button
      className={cn(
        "fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-20 flex min-h-14 items-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-ink shadow-lg transition-transform duration-200 ease-out-expo hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:translate-y-px lg:hidden",
        className
      )}
      onClick={onClick}
      type="button"
    >
      <Icon aria-hidden="true" className="size-5" />
      {label}
    </button>
  )
}
