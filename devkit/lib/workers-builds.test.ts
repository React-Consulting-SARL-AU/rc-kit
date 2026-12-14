import { describe, expect, test } from "bun:test"

import { workerBuilds } from "./workers-builds"

interface Call {
  method: string
  path: string
  body: unknown
}

function cloudflare(settings: { before: unknown; after: unknown }) {
  const calls: Call[] = []
  let written = false

  const fetcher = async (url: string, init?: RequestInit) => {
    const path = url.replace(
      "https://api.cloudflare.com/client/v4/accounts/acc",
      ""
    )
    const method = init?.method ?? "GET"

    calls.push({
      method,
      path,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })

    if (path === "/workers/scripts") {
      return Response.json({
        success: true,
        result: [{ id: "adv-web-prod", tag: "tag-web" }],
      })
    }

    if (method === "PATCH") {
      written = true

      return Response.json({ success: true, result: {} })
    }

    return Response.json({
      success: true,
      result: written ? settings.after : settings.before,
    })
  }

  return { calls, fetcher }
}

const VARIABLES = {
  PUBLIC_TURNSTILE_SITE_KEY: { value: "0x4site", is_secret: false },
}

describe("workerBuilds", () => {
  test("patches the production variables and returns every key present", async () => {
    const { calls, fetcher } = cloudflare({
      before: {
        production_settings: { environment_variables: { BY_HAND: {} } },
      },
      after: {
        production_settings: {
          environment_variables: { BY_HAND: {}, PUBLIC_TURNSTILE_SITE_KEY: {} },
        },
      },
    })

    const keys = await workerBuilds({
      accountId: "acc",
      token: "t",
      fetcher,
    }).write("adv-web-prod", VARIABLES, ["production"])

    expect(keys).toEqual(["BY_HAND", "PUBLIC_TURNSTILE_SITE_KEY"])
    expect(calls.find((call) => call.method === "PATCH")).toEqual({
      method: "PATCH",
      path: "/builds/workers/tag-web",
      body: { production_settings: { environment_variables: VARIABLES } },
    })
  })

  test("refuses a Worker not connected to Workers Builds", async () => {
    const { fetcher } = cloudflare({ before: {}, after: {} })

    await expect(
      workerBuilds({ accountId: "acc", token: "t", fetcher }).write(
        "adv-web-prod",
        VARIABLES,
        ["production"]
      )
    ).rejects.toThrow("Worker non connecté à Workers Builds")
  })

  test("refuses a Worker absent from the account", async () => {
    const { fetcher } = cloudflare({ before: {}, after: {} })

    await expect(
      workerBuilds({ accountId: "acc", token: "t", fetcher }).write(
        "adv-admin-prod",
        VARIABLES,
        ["production"]
      )
    ).rejects.toThrow("Worker introuvable sur le compte acc")
  })

  test("names the token rights when Cloudflare refuses it", async () => {
    const fetcher = async () =>
      Response.json(
        { success: false, errors: [{ code: 10000, message: "denied" }] },
        { status: 403 }
      )

    await expect(
      workerBuilds({ accountId: "acc", token: "t", fetcher }).write(
        "adv-web-prod",
        VARIABLES,
        ["production"]
      )
    ).rejects.toThrow("Workers Builds Configuration : Edit")
  })
})
