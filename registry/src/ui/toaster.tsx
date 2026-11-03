import { BellRing, CircleAlert, CircleCheck, TriangleAlert } from "lucide-react"
import { Toaster as SonnerToaster, type ToasterProps } from "sonner"
import { useUiLabels } from "@/lib/ui-labels"

const ICON_CLASS_NAME = "size-4"

/** Mount once near the root; call `toast.success(…)`, `toast.error(…)` from `sonner` anywhere. */
export function Toaster(props: ToasterProps) {
  const labels = useUiLabels()

  return (
    <SonnerToaster
      closeButton
      duration={3500}
      icons={{
        error: <CircleAlert aria-hidden="true" className={ICON_CLASS_NAME} />,
        info: <BellRing aria-hidden="true" className={ICON_CLASS_NAME} />,
        success: <CircleCheck aria-hidden="true" className={ICON_CLASS_NAME} />,
        warning: (
          <TriangleAlert aria-hidden="true" className={ICON_CLASS_NAME} />
        ),
      }}
      position="top-right"
      toastOptions={{
        closeButtonAriaLabel: labels.close,
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-start gap-3 rounded-md border border-line border-l-4 bg-surface px-4 py-3 text-sm text-ink shadow-lg sm:w-96",
          title: "font-semibold leading-snug",
          description: "leading-snug text-ink-2",
          icon: "mt-0.5 shrink-0",
          actionButton:
            "ml-auto shrink-0 rounded-sm px-2 py-1 text-sm font-medium text-accent hover:bg-accent-soft",
          cancelButton:
            "shrink-0 rounded-sm px-2 py-1 text-sm font-medium text-ink-2 hover:bg-ink/5",
          closeButton:
            "order-last -my-1 -mr-1 grid size-7 shrink-0 place-items-center rounded-sm text-ink-3 hover:bg-ink/5 hover:text-ink",
          success: "border-l-success [&_[data-icon]]:text-success",
          error: "border-l-danger [&_[data-icon]]:text-danger",
          warning: "border-l-warn [&_[data-icon]]:text-warn",
          info: "border-l-accent [&_[data-icon]]:text-accent",
        },
      }}
      {...props}
    />
  )
}
