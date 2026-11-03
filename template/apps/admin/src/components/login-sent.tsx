import { MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export interface TLoginSentProps {
  email: string
  onReset: () => void
}

export function LoginSent({ email, onReset }: TLoginSentProps) {
  return (
    <Card title="Vérifiez vos e-mails">
      <div className="flex flex-col gap-5">
        <MailCheck aria-hidden="true" className="size-8 text-success" />
        <p className="text-sm leading-relaxed text-ink-2">
          Si <strong className="font-semibold text-ink">{email}</strong> a accès
          au back office, un lien valable 15 minutes vient de lui être envoyé.
        </p>
        <Button onClick={onReset}>Utiliser une autre adresse</Button>
      </div>
    </Card>
  )
}
