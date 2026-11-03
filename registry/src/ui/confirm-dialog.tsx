import { AlertDialog } from "@base-ui/react/alert-dialog"
import { TriangleAlert } from "lucide-react"
import { type ReactElement, type ReactNode, useState } from "react"
import { Button } from "@/components/ui/button"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface ConfirmDialogProps {
  cancelLabel?: string
  /** Extra content between the description and the buttons: a reason field, a summary. */
  children?: ReactNode
  confirmLabel?: string
  description: ReactNode
  /** Awaited before closing; a rejected promise keeps the dialog open (report the error yourself). */
  onConfirm: () => unknown
  onOpenChange?: (open: boolean) => void
  open?: boolean
  title: string
  /** Opens the dialog; leave it out and drive `open` yourself. */
  trigger?: ReactElement<Record<string, unknown>>
  /** `danger` for what cannot be undone. */
  tone?: "danger" | "neutral"
}

/** Asks before an action that deserves a sentence of warning; for a quick delete in a row, prefer `ConfirmButton`. */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  open,
  onOpenChange,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const labels = useUiLabels()
  const [innerOpen, setInnerOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const isOpen = open ?? innerOpen

  const setOpen = (next: boolean) => {
    if (busy) {
      return
    }

    setInnerOpen(next)
    onOpenChange?.(next)
  }

  const confirm = async () => {
    setBusy(true)

    try {
      await onConfirm()
      setInnerOpen(false)
      onOpenChange?.(false)
    } catch {
      // The caller reported the failure; the dialog stays open for another try.
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog.Root onOpenChange={setOpen} open={isOpen}>
      {trigger ? <AlertDialog.Trigger render={trigger} /> : null}
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-40 bg-night/50 backdrop-blur-xs transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-lg bg-surface p-5 shadow-2xl outline-none transition-[opacity,transform] duration-200 ease-out-expo data-[ending-style]:scale-96 data-[ending-style]:opacity-0 data-[starting-style]:scale-96 data-[starting-style]:opacity-0">
          <div className="flex gap-4">
            {tone === "danger" ? (
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
                <TriangleAlert aria-hidden="true" className="size-5" />
              </span>
            ) : null}
            <div className="flex min-w-0 flex-col gap-1.5">
              <AlertDialog.Title className="font-display text-lg font-semibold leading-tight text-ink">
                {title}
              </AlertDialog.Title>
              <AlertDialog.Description className="text-sm leading-snug text-ink-2">
                {description}
              </AlertDialog.Description>
            </div>
          </div>
          {children}
          <div
            className={cn(
              "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
              tone === "danger" && "sm:pl-14"
            )}
          >
            <AlertDialog.Close
              disabled={busy}
              render={<Button variant="ghost" />}
            >
              {cancelLabel ?? labels.cancel}
            </AlertDialog.Close>
            <Button
              loading={busy}
              onClick={confirm}
              variant={tone === "danger" ? "destructive" : "primary"}
            >
              {confirmLabel ?? labels.confirm}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
