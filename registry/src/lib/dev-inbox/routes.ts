import { Elysia } from "elysia"
import type { DevInboxStore } from "./store"
import {
  DEV_ROUTES,
  type DevEnvironment,
  type DevOk,
} from "../dev-tools-contract"

const HTML_ESCAPES: Record<string, string> = {
  '"': "&quot;",
  "&": "&amp;",
  "'": "&#39;",
  "<": "&lt;",
  ">": "&gt;",
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char)
}

export interface DevRoutesOptions {
  /** Gets the request, so labels can follow its language. */
  environment: (request: Request) => DevEnvironment | Promise<DevEnvironment>
  inbox: () => DevInboxStore | Promise<DevInboxStore>
  /** True only when `ENVIRONMENT=local`; read per request so a deployed Worker never answers. */
  isLocal: () => boolean
  /** Mounted under the API's own prefix: "/dev" under "/api" gives "/api/dev". */
  prefix?: string
}

const OK: DevOk = { ok: true }

/** The `/api/dev/*` routes the dev toolbar reads; outside local they do not exist, not even as a refusal. */
export function devRoutes({
  environment,
  inbox,
  isLocal,
  prefix = "/dev",
}: DevRoutesOptions) {
  return new Elysia({ aot: false, name: "rc-dev-routes", prefix })
    .onBeforeHandle(({ status }) => {
      if (!isLocal()) {
        return status(404, { message: "Not Found" })
      }
    })
    .get(DEV_ROUTES.environment, ({ request }) => environment(request))
    .get(DEV_ROUTES.inbox, async () => (await inbox()).list())
    .delete(DEV_ROUTES.inbox, async () => {
      await (await inbox()).clear()

      return OK
    })
    .get("/inbox/:id", async ({ params, status }) => {
      const message = await (await inbox()).read(params.id)

      return message ?? status(404, { message: "Not Found" })
    })
    .get("/inbox/:id/html", async ({ params, status }) => {
      const message = await (await inbox()).read(params.id)

      if (!message) {
        return status(404, "Not Found")
      }

      const html =
        message.html ??
        `<pre style="font-family:ui-monospace,monospace;white-space:pre-wrap;padding:1rem">${escapeHtml(message.text)}</pre>`

      return new Response(html, {
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    })
    .post("/inbox/:id/read", async ({ params }) => {
      await (await inbox()).markRead(params.id)

      return OK
    })
}
