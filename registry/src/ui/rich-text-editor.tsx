import { Popover } from "@base-ui/react/popover"
import { Placeholder } from "@tiptap/extensions"
import {
  type Editor,
  EditorContent,
  useEditor,
  useEditorState,
} from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  type LucideIcon,
  Quote,
  Redo2,
  RemoveFormatting,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react"
import {
  type FormEvent,
  type MouseEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { Button, buttonClassName } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field-error"
import {
  IconButton,
  iconButtonSizeClassName,
} from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tooltip } from "@/components/ui/tooltip"
import { useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

const SCHEME_RE = /^[a-z][a-z\d+.-]*:/i
const BARE_EMAIL_RE = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/
const LINK_PROTOCOLS = ["http:", "https:", "mailto:"]

const CONTENT_CLASS_NAME = cn(
  "min-h-32 px-3 py-2.5 text-base leading-relaxed text-ink outline-none sm:text-sm",
  "[&_p+p]:mt-3 [&_p]:my-0",
  "[&_li]:my-0.5 [&_li_p]:my-0 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6",
  "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-line-strong [&_blockquote]:pl-3 [&_blockquote]:text-ink-2",
  "[&_a]:font-medium [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2",
  "[&_p.is-editor-empty:first-child]:before:pointer-events-none [&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0 [&_p.is-editor-empty:first-child]:before:text-ink-4 [&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]"
)

export function isSafeLink(href: string): boolean {
  try {
    return LINK_PROTOCOLS.includes(new URL(href.trim()).protocol)
  } catch {
    return false
  }
}

/** A link typed as `exemple.com` or `nom@exemple.com` still lands on a web page or a mailbox. */
function normalizeLink(
  input: string,
  isAllowed: (href: string) => boolean
): string | null {
  const trimmed = input.trim()

  if (!trimmed) {
    return null
  }

  if (SCHEME_RE.test(trimmed)) {
    return isAllowed(trimmed) ? trimmed : null
  }

  const candidate = BARE_EMAIL_RE.test(trimmed)
    ? `mailto:${trimmed}`
    : `https://${trimmed}`

  return isAllowed(candidate) ? candidate : null
}

function keepSelection(event: MouseEvent) {
  event.preventDefault()
}

function useActiveFormats(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      blockquote: current.isActive("blockquote"),
      bold: current.isActive("bold"),
      bulletList: current.isActive("bulletList"),
      canRedo: current.can().redo(),
      canUndo: current.can().undo(),
      italic: current.isActive("italic"),
      link: current.isActive("link"),
      orderedList: current.isActive("orderedList"),
      underline: current.isActive("underline"),
    }),
  })
}

function ToolbarButton({
  active,
  disabled,
  icon,
  label,
  onClick,
}: {
  active?: boolean
  disabled?: boolean
  icon: LucideIcon
  label: string
  onClick: () => void
}) {
  return (
    <IconButton
      aria-pressed={active}
      className={cn(active && "bg-ink/10 text-ink")}
      disabled={disabled}
      icon={icon}
      label={label}
      onClick={onClick}
      onMouseDown={keepSelection}
      size="sm"
      tooltipSide="bottom"
      variant="ghost"
    />
  )
}

function LinkControl({
  active,
  disabled,
  editor,
  isAllowedLink,
}: {
  active: boolean
  disabled: boolean
  editor: Editor
  isAllowedLink: (href: string) => boolean
}) {
  const { editor: labels } = useUiLabels()
  const inputId = useId()
  const [open, setOpen] = useState(false)
  const [href, setHref] = useState("")
  const [invalid, setInvalid] = useState(false)

  const openChange = (next: boolean) => {
    if (next) {
      setHref(String(editor.getAttributes("link").href ?? ""))
      setInvalid(false)
    }

    setOpen(next)
  }

  const remove = () => {
    editor.chain().focus().extendMarkRange("link").unsetLink().run()
    setOpen(false)
  }

  const apply = (event: FormEvent) => {
    event.preventDefault()

    if (!href.trim()) {
      remove()

      return
    }

    const url = normalizeLink(href, isAllowedLink)

    if (!url) {
      setInvalid(true)

      return
    }

    const chain = editor.chain().focus()

    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain
        .insertContent({
          marks: [{ attrs: { href: url }, type: "link" }],
          text: href.trim(),
          type: "text",
        })
        .run()
    } else {
      chain.extendMarkRange("link").setLink({ href: url }).run()
    }

    setOpen(false)
  }

  return (
    <Popover.Root onOpenChange={openChange} open={open}>
      <Tooltip label={labels.link} side="bottom">
        <Popover.Trigger
          aria-pressed={active}
          className={buttonClassName({
            className: cn(
              iconButtonSizeClassName("sm"),
              active && "bg-ink/10 text-ink"
            ),
            variant: "ghost",
          })}
          disabled={disabled}
          onMouseDown={keepSelection}
        >
          <Link2 aria-hidden="true" className="size-4" />
        </Popover.Trigger>
      </Tooltip>
      <Popover.Portal>
        <Popover.Positioner
          className="z-60"
          collisionPadding={12}
          side="bottom"
          sideOffset={6}
        >
          <Popover.Popup className="w-[min(22rem,calc(100vw-1.5rem))] rounded-lg border border-line bg-surface p-3 shadow-lg outline-none transition-[opacity,transform] duration-150 data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0 motion-reduce:transition-none">
            <form className="flex flex-col gap-2.5" onSubmit={apply}>
              <Label htmlFor={inputId}>{labels.linkUrl}</Label>
              <Input
                aria-invalid={invalid || undefined}
                autoCapitalize="off"
                autoComplete="url"
                autoCorrect="off"
                id={inputId}
                inputMode="url"
                onChange={(event) => {
                  setHref(event.target.value)
                  setInvalid(false)
                }}
                placeholder={labels.linkPlaceholder}
                spellCheck={false}
                value={href}
              />
              <FieldError>{invalid ? labels.linkInvalid : null}</FieldError>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {active ? (
                  <Button onClick={remove} size="sm" variant="ghost">
                    <Unlink aria-hidden="true" className="size-4" />
                    {labels.linkRemove}
                  </Button>
                ) : null}
                <Button size="sm" type="submit" variant="primary">
                  {labels.linkApply}
                </Button>
              </div>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Toolbar({
  disabled,
  editor,
  isAllowedLink,
}: {
  disabled: boolean
  editor: Editor
  isAllowedLink: (href: string) => boolean
}) {
  const { editor: labels } = useUiLabels()
  const active = useActiveFormats(editor)
  const run = () => editor.chain().focus()

  return (
    <div
      aria-label={labels.toolbar}
      className="flex items-center gap-0.5 overflow-x-auto rounded-t-md border-b border-line bg-paper p-1 [scrollbar-width:none]"
      role="toolbar"
    >
      <ToolbarButton
        active={active.bold}
        disabled={disabled}
        icon={Bold}
        label={labels.bold}
        onClick={() => run().toggleBold().run()}
      />
      <ToolbarButton
        active={active.italic}
        disabled={disabled}
        icon={Italic}
        label={labels.italic}
        onClick={() => run().toggleItalic().run()}
      />
      <ToolbarButton
        active={active.underline}
        disabled={disabled}
        icon={Underline}
        label={labels.underline}
        onClick={() => run().toggleUnderline().run()}
      />
      <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-line" />
      <ToolbarButton
        active={active.bulletList}
        disabled={disabled}
        icon={List}
        label={labels.bulletList}
        onClick={() => run().toggleBulletList().run()}
      />
      <ToolbarButton
        active={active.orderedList}
        disabled={disabled}
        icon={ListOrdered}
        label={labels.orderedList}
        onClick={() => run().toggleOrderedList().run()}
      />
      <ToolbarButton
        active={active.blockquote}
        disabled={disabled}
        icon={Quote}
        label={labels.blockquote}
        onClick={() => run().toggleBlockquote().run()}
      />
      <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-line" />
      <LinkControl
        active={active.link}
        disabled={disabled}
        editor={editor}
        isAllowedLink={isAllowedLink}
      />
      <ToolbarButton
        disabled={disabled}
        icon={RemoveFormatting}
        label={labels.clear}
        onClick={() => run().unsetAllMarks().clearNodes().run()}
      />
      <span className="flex-1" />
      <ToolbarButton
        disabled={disabled || !active.canUndo}
        icon={Undo2}
        label={labels.undo}
        onClick={() => run().undo().run()}
      />
      <ToolbarButton
        disabled={disabled || !active.canRedo}
        icon={Redo2}
        label={labels.redo}
        onClick={() => run().redo().run()}
      />
    </div>
  )
}

export interface RichTextEditorProps {
  /** Names the editor when no visible label points at it through `labelledBy`. */
  ariaLabel?: string
  className?: string
  contentClassName?: string
  describedBy?: string
  disabled?: boolean
  id?: string
  invalid?: boolean
  /** Which links may be kept, typed or pasted; http, https and mailto by default. */
  isAllowedLink?: (href: string) => boolean
  labelledBy?: string
  /** Receives "" when the editor is empty, the editor's HTML otherwise. */
  onChange: (html: string) => void
  /** Ctrl or ⌘ + Enter. */
  onSubmit?: () => void
  placeholder?: string
  value: string
}

/** Paragraphs, lists, quotes, bold, italic, underline and links only; sanitize the HTML again on the server. */
export function RichTextEditor({
  ariaLabel,
  className,
  contentClassName,
  describedBy,
  disabled = false,
  id,
  invalid = false,
  isAllowedLink = isSafeLink,
  labelledBy,
  onChange,
  onSubmit,
  placeholder = "",
  value,
}: RichTextEditorProps) {
  const emitted = useRef(value)
  const latest = useRef({ isAllowedLink, onChange, onSubmit, placeholder })

  latest.current = { isAllowedLink, onChange, onSubmit, placeholder }

  const editor = useEditor({
    content: value,
    editable: !disabled,
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        "aria-invalid": invalid ? "true" : "false",
        "aria-multiline": "true",
        class: cn(CONTENT_CLASS_NAME, contentClassName),
        role: "textbox",
      },
      handleKeyDown: (_view, event) => {
        const submit = latest.current.onSubmit

        if (
          event.key === "Enter" &&
          (event.metaKey || event.ctrlKey) &&
          submit
        ) {
          event.preventDefault()
          submit()

          return true
        }

        return false
      },
    },
    extensions: [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        link: {
          autolink: true,
          defaultProtocol: "https",
          isAllowedUri: (url) => latest.current.isAllowedLink(url),
          linkOnPaste: true,
          openOnClick: false,
        },
      }),
      Placeholder.configure({
        placeholder: () => latest.current.placeholder,
      }),
    ],
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => {
      const html = current.isEmpty ? "" : current.getHTML()

      emitted.current = html
      latest.current.onChange(html)
    },
  })

  useEffect(() => {
    if (!editor || value === emitted.current) {
      return
    }

    emitted.current = value
    editor.commands.setContent(value, { emitUpdate: false })
  }, [editor, value])

  useEffect(() => {
    editor?.setEditable(!disabled)
  }, [disabled, editor])

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-md border border-line bg-surface transition-[border-color,box-shadow] duration-200 ease-out-expo",
        "focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20",
        invalid && "border-danger",
        disabled && "bg-paper text-ink-2",
        className
      )}
    >
      {editor ? (
        <Toolbar
          disabled={disabled}
          editor={editor}
          isAllowedLink={isAllowedLink}
        />
      ) : (
        <div className="h-11 rounded-t-md border-b border-line bg-paper pointer-coarse:h-13" />
      )}
      <EditorContent
        className="min-h-0 flex-1 cursor-text overflow-y-auto"
        editor={editor}
      />
      {editor ? null : (
        <div
          aria-hidden="true"
          className={cn(CONTENT_CLASS_NAME, contentClassName)}
        />
      )}
    </div>
  )
}

const HTML_ESCAPES: Record<string, string> = {
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
}
const HTML_SPECIAL_RE = /[&<>"]/g
const PARAGRAPH_BREAK_RE = /\n{2,}/

/** Plain text, such as a filled template, as editor HTML: blank lines split paragraphs. */
export function richTextFromPlain(text: string): string {
  const trimmed = text.trim()

  if (!trimmed) {
    return ""
  }

  return trimmed
    .split(PARAGRAPH_BREAK_RE)
    .map(
      (paragraph) =>
        `<p>${paragraph
          .replace(HTML_SPECIAL_RE, (char) => HTML_ESCAPES[char] ?? char)
          .replaceAll("\n", "<br>")}</p>`
    )
    .join("")
}

/** The words of editor HTML, one block per line; browser only. */
export function plainTextOf(html: string): string {
  if (!html || typeof DOMParser === "undefined") {
    return ""
  }

  const { body } = new DOMParser().parseFromString(html, "text/html")

  for (const element of body.querySelectorAll("br")) {
    element.replaceWith("\n")
  }

  for (const element of body.querySelectorAll("p, li")) {
    element.append("\n")
  }

  return (body.textContent ?? "").trim()
}
