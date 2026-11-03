import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { MessageList } from "@/components/message-list"
import { Card } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { fetchMessages } from "@/lib/messages"
import { QUERY_KEYS } from "@/lib/query-keys"

export const Route = createFileRoute("/_app/")({
  component: DashboardPage,
})

function DashboardPage() {
  const messages = useQuery({
    queryKey: QUERY_KEYS.messages,
    queryFn: fetchMessages,
  })

  return (
    <Card
      title="Messages"
      description="Les demandes envoyées depuis le formulaire de contact du site."
      flush
    >
      {messages.data ? (
        <MessageList messages={messages.data} />
      ) : (
        <div className="grid place-items-center p-10 text-ink-3">
          {messages.isError ? (
            <p className="text-sm text-danger">Chargement impossible.</p>
          ) : (
            <Spinner />
          )}
        </div>
      )}
    </Card>
  )
}
