import { CAPTCHA_HEADER } from "@tpl/shared/edge/turnstile"
import { type FormEvent, useRef, useState } from "react"
import {
  TurnstileChallenge,
  type TTurnstileHandle,
} from "@/components/turnstile-challenge"
import { Button } from "@/components/ui/button"
import { Callout } from "@/components/ui/callout"
import { Card } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { authClient } from "@/lib/auth-client"

const CAPTCHA_UNAVAILABLE =
  "La vérification anti-robot n'a pas pu se charger. Vérifiez votre connexion, puis réessayez."
const CAPTCHA_ERROR_CODES = new Set(["VERIFICATION_FAILED", "MISSING_RESPONSE"])

function sendErrorMessage({
  status,
  code,
}: {
  status: number
  code?: string
}): string {
  if (status === 429) {
    return "Trop de demandes. Patientez une minute avant de réessayer."
  }

  if (status === 403 || (code && CAPTCHA_ERROR_CODES.has(code))) {
    return "La vérification anti-robot a échoué. Réessayez dans quelques secondes."
  }

  return "L'envoi du lien a échoué. Réessayez."
}

export interface TLoginFormProps {
  initialError: string | null
  onSent: (email: string) => void
}

export function LoginForm({ initialError, onSent }: TLoginFormProps) {
  const turnstile = useRef<TTurnstileHandle>(null)
  const [error, setError] = useState(initialError)
  const [pending, setPending] = useState(false)

  async function captchaToken(): Promise<string | null | undefined> {
    try {
      return (await turnstile.current?.getToken()) ?? null
    } catch {
      turnstile.current?.reset()
      return undefined
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const email = String(new FormData(event.currentTarget).get("email")).trim()

    setPending(true)
    setError(null)

    const token = await captchaToken()

    if (token === undefined) {
      setPending(false)
      setError(CAPTCHA_UNAVAILABLE)
      return
    }

    const { error: sendError } = await authClient.signIn.magicLink({
      email,
      callbackURL: "/",
      errorCallbackURL: "/login",
      fetchOptions: token
        ? { headers: { [CAPTCHA_HEADER]: token } }
        : undefined,
    })

    turnstile.current?.reset()
    setPending(false)

    if (sendError) {
      setError(sendErrorMessage(sendError))
      return
    }

    onSent(email)
  }

  return (
    <Card
      title="Connexion"
      description="Recevez un lien de connexion par e-mail, sans mot de passe."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field label="Adresse e-mail" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="vous@exemple.com"
          />
        </Field>
        {error ? <Callout title={error} /> : null}
        <TurnstileChallenge ref={turnstile} action="admin-login" />
        <Button type="submit" variant="primary" loading={pending}>
          Recevoir mon lien
        </Button>
      </form>
    </Card>
  )
}
