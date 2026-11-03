import { env } from "./context"

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify"

export async function verifyTurnstile(
  token: string | undefined,
  remoteIp: string | null
): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) {
    return true
  }

  if (!token) {
    return false
  }

  const form = new FormData()
  form.set("secret", env.TURNSTILE_SECRET_KEY)
  form.set("response", token)
  if (remoteIp) {
    form.set("remoteip", remoteIp)
  }

  const response = await fetch(SITEVERIFY_URL, { method: "POST", body: form })
  if (!response.ok) {
    return false
  }

  const result = (await response.json()) as { success?: boolean }

  return result.success === true
}
