import { z } from "zod"
import { MESSAGE_LIMITS } from "./message-rules"

export const messageInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(MESSAGE_LIMITS.name.min)
    .max(MESSAGE_LIMITS.name.max),
  email: z.email().max(MESSAGE_LIMITS.email.max),
  body: z
    .string()
    .trim()
    .min(MESSAGE_LIMITS.body.min)
    .max(MESSAGE_LIMITS.body.max),
  turnstileToken: z.string().max(MESSAGE_LIMITS.turnstileToken.max).optional(),
  website: z.string().optional(),
})

export type TMessageInput = z.infer<typeof messageInputSchema>

export const messageSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
})

export type TMessageSummary = z.infer<typeof messageSummarySchema>
