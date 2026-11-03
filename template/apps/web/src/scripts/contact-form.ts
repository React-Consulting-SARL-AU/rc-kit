import { MESSAGE_ERRORS } from "@tpl/shared/message-rules"
import {
  getTurnstileToken,
  prepareTurnstile,
  resetTurnstile,
  TurnstileChallengeError,
  TurnstileUnavailableError,
} from "@/scripts/turnstile"

const TEXTS = {
  sending: "Envoi…",
  sent: "Merci, votre message est bien parti.",
  invalid:
    "Vérifiez les champs : nom, e-mail valide et message d'au moins 10 caractères.",
  rateLimited: "Trop d'envois, réessayez dans une minute.",
  captcha: "La vérification anti-robot a échoué. Réessayez.",
  captchaUnavailable:
    "La vérification anti-robot n'a pas pu se charger (bloqueur de contenu ?).",
  failed: "L'envoi a échoué. Réessayez dans un instant.",
}

function setStatus(
  form: HTMLFormElement,
  state: "idle" | "sending" | "sent" | "error",
  text = ""
): void {
  const status = form.querySelector<HTMLElement>("[data-form-status]")

  form.dataset.state = state

  if (status) {
    status.textContent = text
  }
}

async function responseError(response: Response): Promise<string> {
  if (response.status === 429) {
    return TEXTS.rateLimited
  }

  const body = (await response.json().catch(() => null)) as {
    message?: unknown
  } | null

  if (body?.message === MESSAGE_ERRORS.captcha) {
    return TEXTS.captcha
  }

  return response.status === 400 || response.status === 422
    ? TEXTS.invalid
    : TEXTS.failed
}

function thrownError(error: unknown): string {
  if (error instanceof TurnstileUnavailableError) {
    return TEXTS.captchaUnavailable
  }

  return error instanceof TurnstileChallengeError ? TEXTS.captcha : TEXTS.failed
}

async function submit(form: HTMLFormElement): Promise<void> {
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]")

  if (!form.checkValidity()) {
    setStatus(form, "error", TEXTS.invalid)
    return
  }

  button?.setAttribute("disabled", "")
  setStatus(form, "sending", TEXTS.sending)

  try {
    const turnstileToken = await getTurnstileToken(form)
    const fields = Object.fromEntries(new FormData(form))

    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...fields, turnstileToken }),
    })

    if (response.ok) {
      form.reset()
      setStatus(form, "sent", TEXTS.sent)
    } else {
      setStatus(form, "error", await responseError(response))
    }
  } catch (error) {
    setStatus(form, "error", thrownError(error))
  } finally {
    button?.removeAttribute("disabled")
    resetTurnstile(form)
  }
}

for (const form of document.querySelectorAll<HTMLFormElement>(
  "form[data-contact-form]"
)) {
  prepareTurnstile(form)
  form.addEventListener("submit", (event) => {
    event.preventDefault()
    void submit(form)
  })
}
