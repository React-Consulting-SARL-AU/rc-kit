import { Search, X } from "lucide-react"
import type { KeyboardEventHandler } from "react"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export function SearchInput({
  id,
  label,
  value,
  onChange,
  onKeyDown,
  className,
}: {
  className?: string
  id: string
  label: string
  onChange: (value: string) => void
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>
  value: string
}) {
  const labels = useUiLabels()

  return (
    <div className={cn("relative min-w-0", className)}>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4"
      />
      <Input
        autoComplete="off"
        className="pr-11 pl-9 [&::-webkit-search-cancel-button]:hidden"
        enterKeyHint="search"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={label}
        type="search"
        value={value}
      />
      {value ? (
        <IconButton
          className="absolute top-1/2 right-1 -translate-y-1/2"
          icon={X}
          label={labels.clearSearch}
          onClick={() => onChange("")}
        />
      ) : null}
    </div>
  )
}
