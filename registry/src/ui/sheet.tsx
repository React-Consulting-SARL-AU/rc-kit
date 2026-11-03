import { Dialog } from "@base-ui/react/dialog"
import { X } from "lucide-react"
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react"
import { Button } from "@/components/ui/button"
import { Tooltip } from "@/components/ui/tooltip"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

const FIRST_FIELD =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [role="combobox"]:not([data-disabled]), [contenteditable="true"]'

export interface SheetProps {
  children: ReactNode
  description?: ReactNode
  /** Unsaved input: a backdrop tap, Escape or the close button asks before throwing it away. */
  dirty?: boolean
  footer?: ReactNode
  /** A leading mark beside the title: an icon in a circle, an assistant's star. */
  icon?: ReactNode
  /** Defaults to `[data-autofocus]`, else the first field with a mouse or keyboard, the close button on touch (no keyboard popping up). */
  initialFocus?: RefObject<HTMLElement | null>
  onOpenChange: (open: boolean) => void
  open: boolean
  size?: "md" | "lg"
  title: string
}

/** A bottom sheet under the thumb on a phone, a side panel on a desk. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  icon,
  dirty = false,
  initialFocus,
  size = "md",
  children,
}: SheetProps) {
  const labels = useUiLabels()
  const body = useRef<HTMLDivElement>(null)
  const keep = useRef<HTMLButtonElement>(null)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (!(open && dirty)) {
      setConfirming(false)
    }
  }, [open, dirty])

  useEffect(() => {
    if (confirming) {
      keep.current?.focus()
    }
  }, [confirming])

  const handleOpenChange = (next: boolean) => {
    if (!next && dirty) {
      setConfirming(true)

      return
    }

    onOpenChange(next)
  }

  const focusFirst =
    initialFocus ??
    ((openType: string) => {
      const autofocus =
        body.current?.querySelector<HTMLElement>("[data-autofocus]")

      if (autofocus) {
        return autofocus
      }

      return openType === "touch"
        ? true
        : (body.current?.querySelector<HTMLElement>(FIRST_FIELD) ?? true)
    })

  return (
    <Dialog.Root onOpenChange={handleOpenChange} open={open}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-night/50 backdrop-blur-xs transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-lg bg-surface shadow-2xl outline-none",
            "transition-transform duration-300 ease-out-expo data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full",
            "lg:inset-y-0 lg:right-0 lg:left-auto lg:max-h-none lg:rounded-none lg:border-l lg:border-line",
            "lg:data-[ending-style]:translate-x-full lg:data-[ending-style]:translate-y-0 lg:data-[starting-style]:translate-x-full lg:data-[starting-style]:translate-y-0",
            size === "lg" ? "lg:w-176" : "lg:w-128"
          )}
          initialFocus={focusFirst}
        >
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line lg:hidden" />
          <header className="flex items-start gap-3 border-b border-line px-5 py-4">
            {icon}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Dialog.Title className="font-display text-lg font-semibold leading-tight text-ink">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description
                  className="text-sm leading-snug text-ink-2"
                  render={<div />}
                >
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Tooltip label={labels.close}>
              <Dialog.Close className="-mr-2 grid size-10 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
                <X aria-hidden="true" className="size-5" />
              </Dialog.Close>
            </Tooltip>
          </header>
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5"
            ref={body}
          >
            {children}
          </div>
          {confirming ? (
            <div
              className="reveal pb-safe flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-warn bg-warn-soft px-5 pt-3"
              role="alert"
            >
              <p className="flex min-w-0 flex-col">
                <span className="font-semibold leading-snug text-ink">
                  {labels.discardTitle}
                </span>
                <span className="text-sm text-ink-2">{labels.discardBody}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={() => setConfirming(false)}
                  ref={keep}
                  size="sm"
                  variant="ghost"
                >
                  {labels.discardKeep}
                </Button>
                <Button
                  onClick={() => {
                    setConfirming(false)
                    onOpenChange(false)
                  }}
                  size="sm"
                  variant="danger"
                >
                  {labels.discardLeave}
                </Button>
              </div>
            </div>
          ) : null}
          {footer ? (
            <footer
              className={cn(
                "pb-safe flex flex-wrap items-center justify-end gap-2 border-t border-line bg-paper px-5 pt-3",
                confirming && "hidden"
              )}
            >
              {footer}
            </footer>
          ) : null}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
