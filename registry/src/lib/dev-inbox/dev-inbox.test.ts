import { describe, expect, it } from "bun:test"
import { devRoutes } from "@/lib/dev-inbox/routes"
import { createDevAwareSender } from "@/lib/dev-inbox/send"
import {
  createMemoryDevInbox,
  createR2DevInbox,
  type DevInboxBucket,
} from "@/lib/dev-inbox/store"

function memoryBucket(): DevInboxBucket {
  const objects = new Map<
    string,
    { body: string; customMetadata?: Record<string, string> }
  >()

  return {
    delete: async (keys) => {
      for (const key of [keys].flat()) {
        objects.delete(key)
      }
    },
    get: async (key) => {
      const object = objects.get(key)

      return object ? { text: async () => object.body } : null
    },
    list: async ({ prefix }) => ({
      objects: [...objects.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, object]) => ({
          customMetadata: object.customMetadata,
          key,
        })),
      truncated: false,
    }),
    put: async (key, body, options) => {
      objects.set(key, { body, customMetadata: options?.customMetadata })

      return null
    },
  }
}

const environment = () => ({ entries: [], environment: "local", links: [] })

describe("dev inbox", () => {
  it("captures e-mails locally instead of delivering them", async () => {
    const inbox = createR2DevInbox(memoryBucket())
    const delivered: string[] = []
    const send = createDevAwareSender({
      deliver: async (email) => {
        delivered.push(email.to)
      },
      inbox: () => inbox,
      isLocal: () => true,
      log: () => undefined,
    })

    await send({
      subject: "Lien",
      text: "https://x.test/auth?token=1",
      to: "a@b.test",
    })

    const [summary] = await inbox.list()

    expect(delivered).toEqual([])
    expect(summary?.subject).toBe("Lien")
    expect(summary?.readAt).toBeNull()
  })

  it("answers 404 outside local and serves the inbox locally", async () => {
    const inbox = createMemoryDevInbox()
    const recorded = await inbox.record({
      subject: "Hi",
      text: "<b>x</b>",
      to: "a@b.test",
    })
    const local = devRoutes({
      environment,
      inbox: () => inbox,
      isLocal: () => true,
    })
    const deployed = devRoutes({
      environment,
      inbox: () => inbox,
      isLocal: () => false,
    })

    const list = await local.handle(new Request("http://localhost/dev/inbox"))
    const html = await local.handle(
      new Request(`http://localhost/dev/inbox/${recorded.id}/html`)
    )
    const hidden = await deployed.handle(
      new Request("http://localhost/dev/inbox")
    )

    expect(((await list.json()) as unknown[]).length).toBe(1)
    expect(await html.text()).toContain("&lt;b&gt;x&lt;/b&gt;")
    expect(hidden.status).toBe(404)
  })

  it("hands the request to environment() so labels follow its language", async () => {
    const routes = devRoutes({
      environment: (request) => ({
        entries: [],
        environment: request.headers.get("accept-language") ?? "",
        links: [],
      }),
      inbox: createMemoryDevInbox,
      isLocal: () => true,
    })

    const response = await routes.handle(
      new Request("http://localhost/dev/environment", {
        headers: { "accept-language": "en" },
      })
    )

    expect(
      ((await response.json()) as { environment: string }).environment
    ).toBe("en")
  })
})
