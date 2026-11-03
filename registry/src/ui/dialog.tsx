import { Dialog as BaseDialog } from "@base-ui/react/dialog"
import { X } from "lucide-react"
import type { ReactNode } from "react"
import { Tooltip } from "@/components/ui/tooltip"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface DialogProps {
  children: ReactNode
  className?: string
  description?: string
  footer?: ReactNode
  onOpenChange: (open: boolean) => void
  open: boolean
  size?: "sm" | "md" | "lg"
  title: string
}

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-3xl",
} as const

/** A centred modal for content that is not a form about one record (use `Sheet` / `FormSheet` for that). */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = "md",
  className,
  children,
}: DialogProps) {
  const labels = useUiLabels()

  return (
    <BaseDialog.Root onOpenChange={onOpenChange} open={open}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-40 bg-night/50 backdrop-blur-xs transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <BaseDialog.Popup
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[min(90dvh,48rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg bg-surface shadow-2xl outline-none",
            "transition-[opacity,transform] duration-200 ease-out-expo data-[ending-style]:scale-96 data-[ending-style]:opacity-0 data-[starting-style]:scale-96 data-[starting-style]:opacity-0",
            SIZES[size],
            className
          )}
        >
          <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
            <div className="flex min-w-0 flex-col gap-1">
              <BaseDialog.Title className="font-display text-lg font-semibold leading-tight text-ink">
                {title}
              </BaseDialog.Title>
              {description ? (
                <BaseDialog.Description className="text-sm leading-snug text-ink-2">
                  {description}
                </BaseDialog.Description>
              ) : null}
            </div>
            <Tooltip label={labels.close}>
              <BaseDialog.Close className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
                <X aria-hidden="true" className="size-4" />
              </BaseDialog.Close>
            </Tooltip>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 text-sm text-ink">
            {children}
          </div>
          {footer ? (
            <footer className="flex flex-wrap items-center justify-end gap-2 rounded-b-lg border-t border-line bg-paper px-5 py-3">
              {footer}
            </footer>
          ) : null}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
