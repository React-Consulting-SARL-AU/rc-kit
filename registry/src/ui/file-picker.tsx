import { FileText, ImageIcon, Paperclip, X } from "lucide-react"
import { useState } from "react"
import { Tooltip } from "@/components/ui/tooltip"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

const KILOBYTE = 1024

export function fileSizeLabel(bytes: number, locale: string): string {
  const megabytes = bytes >= KILOBYTE * KILOBYTE

  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: megabytes ? 1 : 0,
    style: "unit",
    unit: megabytes ? "megabyte" : "kilobyte",
    unitDisplay: "short",
  }).format(
    megabytes ? bytes / (KILOBYTE * KILOBYTE) : Math.max(1, bytes / KILOBYTE)
  )
}

function fileKey(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}`
}

/** A drop zone and the list of picked files, each removable; the files stay in the caller's state. */
export function FilePicker({
  accept,
  capture,
  className,
  compact = false,
  files,
  id,
  multiple = false,
  onChange,
}: {
  accept?: string
  capture?: "environment" | "user"
  className?: string
  compact?: boolean
  files: File[]
  id: string
  multiple?: boolean
  onChange: (files: File[]) => void
}) {
  const labels = useUiLabels()
  const [dragging, setDragging] = useState(false)

  const add = (incoming: File[]) => {
    if (incoming.length === 0) {
      return
    }

    if (!multiple) {
      onChange(incoming.slice(0, 1))

      return
    }

    const known = new Set(files.map(fileKey))

    onChange([
      ...files,
      ...incoming.filter((file) => !known.has(fileKey(file))),
    ])
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label
        className={cn(
          "relative flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-line-strong bg-surface px-4",
          compact ? "min-h-11 py-1.5" : "min-h-14 py-3",
          "transition-colors duration-200 hover:border-accent has-focus-visible:border-accent has-focus-visible:ring-3 has-focus-visible:ring-accent/20",
          dragging && "border-accent bg-accent-soft"
        )}
        htmlFor={id}
      >
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-sm bg-accent-soft text-accent-deep",
            compact ? "size-7" : "size-9"
          )}
        >
          <Paperclip aria-hidden="true" className="size-4" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-medium text-ink">
            {multiple ? labels.chooseFiles : labels.chooseFile}
          </span>
          <span
            className={cn(
              "text-xs text-ink-3",
              compact ? "hidden" : "hidden sm:block"
            )}
          >
            {labels.dropFiles}
          </span>
        </span>
        <input
          accept={accept}
          capture={capture}
          className="absolute inset-0 cursor-pointer opacity-0"
          id={id}
          multiple={multiple}
          onChange={(event) => {
            setDragging(false)
            add(Array.from(event.target.files ?? []))
            event.target.value = ""
          }}
          onDragEnter={() => setDragging(true)}
          onDragLeave={() => setDragging(false)}
          onDrop={() => setDragging(false)}
          type="file"
        />
      </label>

      {files.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {files.map((file, index) => {
            const Icon = file.type.startsWith("image/") ? ImageIcon : FileText

            return (
              <li
                className="flex min-h-11 items-center gap-3 rounded-md border border-line bg-paper pr-1 pl-3"
                key={fileKey(file)}
              >
                <Icon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-ink-3"
                />
                <span className="min-w-0 flex-1 truncate text-sm text-ink">
                  {file.name}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-ink-3">
                  {fileSizeLabel(file.size, labels.locale)}
                </span>
                <Tooltip label={labels.removeFile(file.name)}>
                  <button
                    className="grid size-9 shrink-0 place-items-center rounded-sm text-ink-3 hover:text-danger focus-visible:outline-2 focus-visible:outline-accent pointer-coarse:size-11"
                    onClick={() =>
                      onChange(
                        files.filter((_, position) => position !== index)
                      )
                    }
                    type="button"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
