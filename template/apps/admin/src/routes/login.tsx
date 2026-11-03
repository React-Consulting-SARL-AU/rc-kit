import { PROJECT_TITLE } from "@tpl/shared/project"
import { createFileRoute, redirect } from "@tanstack/react-router"
import { useState } from "react"
import { LoginForm } from "@/components/login-form"
import { LoginSent } from "@/components/login-sent"
import { getSessionUser } from "@/lib/session"

const LINK_ERRORS: Record<string, string> = {
  INVALID_TOKEN: "Ce lien a déjà servi ou n'est plus valable.",
  EXPIRED_TOKEN: "Ce lien a expiré. Demandez-en un nouveau.",
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { error?: string } => ({
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  beforeLoad: async () => {
    if (await getSessionUser()) {
      throw redirect({ to: "/" })
    }
  },
  head: () => ({ meta: [{ title: `Connexion · ${PROJECT_TITLE}` }] }),
  component: LoginPage,
})

function LoginPage() {
  const { error } = Route.useSearch()
  const [sentTo, setSentTo] = useState<string | null>(null)

  const linkError = error
    ? (LINK_ERRORS[error] ?? "La connexion a échoué. Réessayez.")
    : null

  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center font-display text-sm font-semibold text-ink-3">
          {PROJECT_TITLE}
        </p>
        {sentTo ? (
          <LoginSent email={sentTo} onReset={() => setSentTo(null)} />
        ) : (
          <LoginForm initialError={linkError} onSent={setSentTo} />
        )}
      </div>
    </main>
  )
}
