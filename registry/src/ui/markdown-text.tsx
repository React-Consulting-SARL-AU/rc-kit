import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

const BOLD_RE = /\*\*([^*]+)\*\*/g
const HEADING_RE = /^#{1,4}\s+/
const BULLET_RE = /^\s*[-*•]\s+/
const NUMBERED_RE = /^\s*\d+[.)]\s+/

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  let last = 0

  for (const match of text.matchAll(BOLD_RE)) {
    parts.push(text.slice(last, match.index))
    parts.push(<strong key={match.index}>{match[1]}</strong>)
    last = (match.index ?? 0) + match[0].length
  }

  parts.push(text.slice(last))

  return parts
}

/** The little markdown an AI assistant writes: headings, lists and bold. Nothing is rendered as HTML. */
export function MarkdownText({
  className,
  text,
}: {
  className?: string
  text: string
}) {
  const blocks: ReactNode[] = []
  let bullets: { key: string; text: string }[] = []

  const flush = () => {
    if (bullets.length === 0) {
      return
    }

    blocks.push(
      <ul
        className="flex list-none flex-col gap-1 pl-0"
        key={`list-${blocks.length}`}
      >
        {bullets.map((item) => (
          <li
            className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-1.5 before:rounded-full before:bg-accent"
            key={item.key}
          >
            {inline(item.text)}
          </li>
        ))}
      </ul>
    )
    bullets = []
  }

  for (const [index, line] of text.split("\n").entries()) {
    if (BULLET_RE.test(line) || NUMBERED_RE.test(line)) {
      bullets.push({
        key: `line-${index}`,
        text: line.replace(BULLET_RE, "").replace(NUMBERED_RE, ""),
      })
      continue
    }

    flush()

    if (HEADING_RE.test(line)) {
      blocks.push(
        <p className="pt-1 font-semibold text-ink" key={`h-${index}`}>
          {line.replace(HEADING_RE, "")}
        </p>
      )
    } else if (line.trim()) {
      blocks.push(<p key={`p-${index}`}>{inline(line)}</p>)
    }
  }

  flush()

  return (
    <div
      className={cn("flex flex-col gap-2 text-sm leading-relaxed", className)}
    >
      {blocks}
    </div>
  )
}
