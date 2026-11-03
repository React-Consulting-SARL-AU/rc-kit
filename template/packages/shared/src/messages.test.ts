import { describe, expect, test } from "bun:test"
import { messageInputSchema } from "./messages"

const VALID = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  body: "Bonjour, je voudrais un devis.",
}

describe("messageInputSchema", () => {
  test("accepts a complete message", () => {
    expect(messageInputSchema.safeParse(VALID).success).toBe(true)
  })

  test("rejects an invalid e-mail", () => {
    const result = messageInputSchema.safeParse({ ...VALID, email: "ada" })

    expect(result.success).toBe(false)
  })

  test("rejects a body that is too short once trimmed", () => {
    const result = messageInputSchema.safeParse({ ...VALID, body: "   hi   " })

    expect(result.success).toBe(false)
  })
})
