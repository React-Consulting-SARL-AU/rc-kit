import { MESSAGE_ERRORS } from "@tpl/shared/message-rules"
import type { TMessageInput } from "@tpl/shared/messages"
import { Elysia } from "elysia"
import { renderNewMessageEmail } from "../emails/new-message"
import { sendEmail } from "../emails/send"
import { env, prisma } from "../lib/context"
import { adminEmails } from "../lib/environment"
import { verifyTurnstile } from "../lib/turnstile"
import { messageBody } from "../schemas"

async function notifyAdmins(message: TMessageInput): Promise<void> {
  const results = await Promise.allSettled(
    adminEmails().map((to) =>
      sendEmail(renderNewMessageEmail({ to, message, adminUrl: env.ADMIN_URL }))
    )
  )

  for (const result of results) {
    if (result.status === "rejected") {
      console.error("[messages] notification failed", result.reason)
    }
  }
}

export const messageRoutes = new Elysia().post(
  "/messages",
  async ({ body, request, status }) => {
    if (body.website) {
      return { ok: true }
    }

    const ip = request.headers.get("cf-connecting-ip")
    const { success } = await env.MESSAGES_RATE_LIMITER.limit({
      key: ip ?? "local",
    })
    if (!success) {
      return status(429, { message: MESSAGE_ERRORS.rateLimited })
    }

    if (!(await verifyTurnstile(body.turnstileToken, ip))) {
      return status(400, { message: MESSAGE_ERRORS.captcha })
    }

    const message = {
      name: body.name.trim(),
      email: body.email.trim().toLowerCase(),
      body: body.body.trim(),
    }

    await prisma.message.create({
      data: { id: crypto.randomUUID(), ...message },
    })
    await notifyAdmins(message)

    return { ok: true }
  },
  { body: messageBody }
)
