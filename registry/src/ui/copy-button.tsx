import { Check, Copy } from "lucide-react"
import {
  Button,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export interface CopyButtonProps {
  className?: string
  copiedLabel?: string
  /** Icon only, the label in a tooltip: for a value already shown next to it. */
  iconOnly?: boolean
  label?: string
  onCopied?: () => void
  size?: ButtonSize
  value: string
  variant?: ButtonVariant
}

export function CopyButton({
  value,
  label,
  copiedLabel,
  iconOnly = false,
  onCopied,
  size = "sm",
  variant = iconOnly ? "ghost" : "secondary",
  className,
}: CopyButtonProps) {
  const labels = useUiLabels()
  const { copied, copy } = useCopyToClipboard()
  const idleText = label ?? labels.copy
  const doneText = copiedLabel ?? labels.copied

  const handleCopy = async () => {
    if (await copy(value)) {
      onCopied?.()
    }
  }

  if (iconOnly) {
    return (
      <IconButton
        className={cn(copied && "text-success hover:text-success", className)}
        icon={copied ? Check : Copy}
        label={copied ? doneText : idleText}
        onClick={handleCopy}
        size={size === "sm" ? "sm" : "md"}
        variant={variant}
      />
    )
  }

  const Icon = copied ? Check : Copy

  return (
    <Button
      aria-live="polite"
      className={className}
      onClick={handleCopy}
      size={size}
      variant={variant}
    >
      <Icon
        aria-hidden="true"
        className={cn("size-4", copied && "text-success")}
      />
      {copied ? doneText : idleText}
    </Button>
  )
}
