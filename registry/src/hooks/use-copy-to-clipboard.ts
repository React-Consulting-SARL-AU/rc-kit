import { useEffect, useState } from "react"
import { toast } from "sonner"
import { useUiLabels } from "@/lib/ui-labels"

const COPIED_FOR_MS = 2000

/** `copied` turns true for two seconds after a copy; a refused clipboard shows an error toast. */
export function useCopyToClipboard() {
  const labels = useUiLabels()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) {
      return
    }

    const timer = setTimeout(() => setCopied(false), COPIED_FOR_MS)

    return () => clearTimeout(timer)
  }, [copied])

  const copy = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)

      return true
    } catch {
      toast.error(labels.copyFailed)

      return false
    }
  }

  return { copied, copy }
}
