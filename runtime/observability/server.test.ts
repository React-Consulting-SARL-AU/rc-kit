import { describe, expect, test } from "bun:test"
import type { TAnonymizableEvent } from "./anonymize"
import {
  loggableError,
  reportableContext,
  scrubServerEvent,
  serverErrorOptions,
  withholdModelPayload,
} from "./server"

const DSN = "https://public@o1.ingest.de.sentry.io/2"

describe("serverErrorOptions", () => {
  test("is enabled only in production with a DSN", () => {
    expect(
      serverErrorOptions({
        env: { ENVIRONMENT: "production", SENTRY_DSN: DSN },
        service: "tpl-admin",
      }).enabled
    ).toBe(true)
    expect(
      serverErrorOptions({
        env: { ENVIRONMENT: "local", SENTRY_DSN: DSN },
        service: "tpl-admin",
      }).enabled
    ).toBe(false)
    expect(
      serverErrorOptions({
        env: { ENVIRONMENT: "production", SENTRY_DSN: "" },
        service: "tpl-admin",
      }).enabled
    ).toBe(false)
  })

  test("tags the service, sets the release and drops console and fetch breadcrumbs", () => {
    const options = serverErrorOptions({
      env: { ENVIRONMENT: "production", SENTRY_DSN: DSN },
      release: "abc123",
      service: "tpl-admin",
    })
    const kept = options.integrations([
      { name: "Console" },
      { name: "Fetch" },
      { name: "LinkedErrors" },
    ])

    expect(options.initialScope).toEqual({ tags: { service: "tpl-admin" } })
    expect(options.release).toBe("abc123")
    expect(kept).toEqual([{ name: "LinkedErrors" }])
  })

  test("scrubs events with the server allowlists plus the project's own keys", () => {
    const options = serverErrorOptions({
      allowlists: { tagKeys: ["listing_kind"] },
      env: { ENVIRONMENT: "production", SENTRY_DSN: DSN },
      service: "tpl-admin",
    })
    const raw: TAnonymizableEvent = {
      message: "failed for jane@example.com",
      request: {
        headers: { cookie: "x" },
        url: "https://example.com/u/42?q=1",
      },
      tags: { account_id: "a1", listing_kind: "villa", service: "tpl-admin" },
      user: { email: "jane@example.com" },
    }
    const event = options.beforeSend(raw)

    expect(event.message).toBe("failed for [email]")
    expect(event.request).toEqual({ url: "https://example.com/u/:id" })
    expect(event.tags).toEqual({ listing_kind: "villa", service: "tpl-admin" })
    expect(event.user).toEqual({})
  })
})

describe("reportableContext", () => {
  test("keeps allowlisted keys and templates paths", () => {
    expect(
      reportableContext({
        accountId: "acc_1",
        job_name: "nightly",
        pathname: "/clients/123/edit",
        status: 500,
      })
    ).toEqual({
      extra: { pathname: "/clients/:id/edit", status: 500 },
      tags: { job_name: "nightly" },
    })
  })
})

describe("model payload withholding", () => {
  const WITHHELD = "Error (message withheld: may quote model input)"

  function eventOf(message: string): TAnonymizableEvent {
    return { exception: { values: [{ type: "Error", value: message }] } }
  }

  test("withholds a message whose error carries a model call", () => {
    const error = Object.assign(new Error("bad prompt: lines"), {
      prompt: "invoice lines",
    })
    const event = withholdModelPayload(eventOf(error.message), {
      originalException: error,
    })

    expect(event.exception?.values?.[0]?.value).toBe(WITHHELD)
  })

  test("withholds a provider error found in the cause chain", () => {
    const provider = Object.assign(new Error("quoted input"), {
      name: "AI_APICallError",
    })
    const event = withholdModelPayload(eventOf("failed"), {
      originalException: new Error("failed", { cause: provider }),
    })

    expect(event.exception?.values?.[0]?.value).toBe(WITHHELD)
  })

  test("keeps an ordinary message", () => {
    const event = withholdModelPayload(eventOf("plain"), {
      originalException: new Error("plain"),
    })

    expect(event.exception?.values?.[0]?.value).toBe("plain")
  })

  test("is applied by the scrubber and by the options beforeSend", () => {
    const error = Object.assign(new Error("secret"), { messages: [] })
    const scrubbed = scrubServerEvent(eventOf("secret"), undefined, {
      originalException: error,
    })
    const viaOptions = serverErrorOptions({
      env: { ENVIRONMENT: "production", SENTRY_DSN: DSN },
      service: "tpl-admin",
    }).beforeSend(eventOf("secret"), { originalException: error })

    expect(scrubbed.exception?.values?.[0]?.value).toBe(WITHHELD)
    expect(viaOptions.exception?.values?.[0]?.value).toBe(WITHHELD)
  })

  test("loggableError withholds the message from the stack's first line too", () => {
    const error = Object.assign(new Error("quoted"), { prompt: "x" })
    error.stack = "Error: quoted\n    at a (b.js:1:1)\n    at c (d.js:2:2)"
    const { message, stack } = loggableError(error)

    expect(message).toBe(WITHHELD)
    expect(stack).not.toContain("quoted")
    expect(stack?.split("\n")).toHaveLength(3)
    expect(loggableError("boom")).toEqual({ message: "boom" })
  })
})
