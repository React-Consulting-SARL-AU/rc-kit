import { RotateCcw } from "lucide-react"
import {
  Button,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button"
import { useUiLabels } from "@/lib/ui-labels"

export function RetryButton({
  onRetry,
  retrying = false,
  size = "sm",
  variant = "secondary",
  className,
}: {
  className?: string
  onRetry: () => void
  retrying?: boolean
  size?: ButtonSize
  variant?: ButtonVariant
}) {
  const labels = useUiLabels()

  return (
    <Button
      className={className}
      loading={retrying}
      onClick={onRetry}
      size={size}
      variant={variant}
    >
      {retrying ? null : <RotateCcw aria-hidden="true" className="size-4" />}
      {labels.retry}
    </Button>
  )
}
