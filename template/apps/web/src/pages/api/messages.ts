import { MESSAGE_ERRORS } from "@tpl/shared/message-rules"
import { messageInputSchema } from "@tpl/shared/messages"
import type { APIRoute } from "astro"
import { apiFetch } from "@/lib/api"

const FORWARDED_HEADERS = ["cf-connecting-ip", "user-agent"]

// The form posts same-origin; the admin Worker owns the messages, so the site only checks the contract and relays.
export const POST: APIRoute = async ({ request }) => {
  const parsed = messageInputSchema.safeParse(
    await request.json().catch(() => null)
  )

  if (!parsed.success) {
    return Response.json({ message: MESSAGE_ERRORS.invalid }, { status: 400 })
  }

  const headers = new Headers({ "content-type": "application/json" })

  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name)
    if (value) {
      headers.set(name, value)
    }
  }

  return apiFetch("/api/messages", {
    method: "POST",
    headers,
    body: JSON.stringify(parsed.data),
  })
}
