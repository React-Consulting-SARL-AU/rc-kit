import { type ReactNode, type RefObject, useEffect, useId, useRef } from "react"
import type { FieldValues, UseFormReturn } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { useUiLabels } from "@/lib/ui-labels"

export interface FormSheetProps<Input extends FieldValues, Output> {
  children: ReactNode
  /** Sits at the start of the footer: usually a `ConfirmButton` that deletes. */
  danger?: ReactNode
  /** Values the form starts from each time the sheet opens; leave it out to reset the form yourself. */
  defaults?: NoInfer<Input>
  description?: string
  /** Unsaved state the form does not hold (picked files, a list edited apart). */
  dirty?: boolean
  form: UseFormReturn<Input, unknown, Output>
  initialFocus?: RefObject<HTMLElement | null>
  onOpenChange: (open: boolean) => void
  onSubmit: (values: Output) => unknown
  open: boolean
  size?: "md" | "lg"
  submitLabel?: string
  submitting?: boolean
  title: string
}

/** A sheet that edits one thing: a real form (Enter submits), field errors through `Field`, a guard on unsaved input, the standard footer. */
export function FormSheet<Input extends FieldValues, Output = Input>({
  open,
  onOpenChange,
  title,
  description,
  form,
  defaults,
  dirty = false,
  children,
  onSubmit,
  submitting = false,
  submitLabel,
  danger,
  initialFocus,
  size,
}: FormSheetProps<Input, Output>) {
  const labels = useUiLabels()
  const formId = useId()
  const latestDefaults = useRef(defaults)

  latestDefaults.current = defaults

  useEffect(() => {
    if (open && latestDefaults.current) {
      form.reset(latestDefaults.current)
    }
  }, [open, form])

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(values)
    } catch {
      // The caller's mutation already reported the error; the form only has to stay open.
    }
  })

  return (
    <Sheet
      description={description}
      dirty={(form.formState.isDirty || dirty) && !submitting}
      footer={
        <>
          {danger ? <div className="mr-auto flex">{danger}</div> : null}
          <Button onClick={() => onOpenChange(false)} variant="ghost">
            {labels.cancel}
          </Button>
          <Button
            form={formId}
            loading={submitting}
            type="submit"
            variant="primary"
          >
            {submitLabel ?? labels.save}
          </Button>
        </>
      }
      initialFocus={initialFocus}
      onOpenChange={onOpenChange}
      open={open}
      size={size}
      title={title}
    >
      <form
        className="flex flex-col gap-6"
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.stopPropagation()
          void submit(event)
        }}
      >
        {children}
      </form>
    </Sheet>
  )
}
