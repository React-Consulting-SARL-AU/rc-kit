import { MESSAGE_LIMITS } from "@tpl/shared/message-rules"
import { t } from "elysia"

export const messageBody = t.Object({
  name: t.String({
    minLength: MESSAGE_LIMITS.name.min,
    maxLength: MESSAGE_LIMITS.name.max,
  }),
  email: t.String({ format: "email", maxLength: MESSAGE_LIMITS.email.max }),
  body: t.String({
    minLength: MESSAGE_LIMITS.body.min,
    maxLength: MESSAGE_LIMITS.body.max,
  }),
  turnstileToken: t.Optional(
    t.String({ maxLength: MESSAGE_LIMITS.turnstileToken.max })
  ),
  website: t.Optional(t.String()),
})
