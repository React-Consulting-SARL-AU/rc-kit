// Zod-free, so the site's browser bundle can import it without pulling the schemas in.

export const MESSAGE_LIMITS = {
  name: { min: 2, max: 120 },
  email: { max: 200 },
  body: { min: 10, max: 4000 },
  turnstileToken: { max: 4096 },
} as const

export const MESSAGE_ERRORS = {
  captcha: "captcha",
  rateLimited: "rate-limited",
  invalid: "invalid",
} as const

export type TMessageError = (typeof MESSAGE_ERRORS)[keyof typeof MESSAGE_ERRORS]
