import { Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface SaveBarProps {
  className?: string
  dirty: boolean
  /** Submits this form instead of calling `onSave`. */
  form?: string
  onReset: () => void
  onSave?: () => void
  saving?: boolean
}

/** Under an edited panel: says changes are waiting, and offers to drop or save them. */
export function SaveBar({
  dirty,
  saving = false,
  onSave,
  onReset,
  form,
  className,
}: SaveBarProps) {
  const labels = useUiLabels()

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-x-4 gap-y-3 border-t border-line bg-paper px-4 py-3 sm:px-6",
        className
      )}
    >
      {dirty ? (
        <p
          className="mr-auto flex items-center gap-2 text-sm font-medium text-ink-2"
          role="status"
        >
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full bg-accent"
          />
          {labels.unsaved}
        </p>
      ) : null}
      <div className="flex w-full gap-2 sm:w-auto">
        {dirty ? (
          <Button
            className="flex-1 sm:flex-none"
            disabled={saving}
            onClick={onReset}
            variant="ghost"
          >
            {labels.cancel}
          </Button>
        ) : null}
        <Button
          className="flex-1 sm:flex-none"
          disabled={!dirty}
          form={form}
          loading={saving}
          onClick={form ? undefined : onSave}
          type={form ? "submit" : "button"}
          variant="primary"
        >
          <Save aria-hidden="true" className="size-4" />
          {labels.save}
        </Button>
      </div>
    </div>
  )
}
