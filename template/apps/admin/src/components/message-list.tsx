import type { TMessageSummary } from "@tpl/shared/messages"
import { Inbox } from "lucide-react"

const DATE_FORMAT = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
})

export function MessageList({ messages }: { messages: TMessageSummary[] }) {
  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <Inbox aria-hidden="true" className="size-6 text-ink-4" />
        <p className="text-sm text-ink-3">Aucun message pour l'instant.</p>
      </div>
    )
  }

  return (
    <ul className="divide-y divide-line">
      {messages.map((message) => (
        <li key={message.id} className="flex flex-col gap-1.5 px-5 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="text-sm font-semibold text-ink">
              {message.name}{" "}
              <a
                href={`mailto:${message.email}`}
                className="font-normal text-ink-2 underline-offset-2 hover:underline"
              >
                {message.email}
              </a>
            </p>
            <time dateTime={message.createdAt} className="text-xs text-ink-3">
              {DATE_FORMAT.format(new Date(message.createdAt))}
            </time>
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-line text-ink-2">
            {message.body}
          </p>
        </li>
      ))}
    </ul>
  )
}
