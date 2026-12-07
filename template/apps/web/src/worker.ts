import astro from "@astrojs/cloudflare/entrypoints/server"
import {
  ERROR_TUNNEL_PATH,
  serveErrorTunnel,
} from "@tpl/shared/observability/error-tunnel"
import {
  reportServerError,
  withErrorTracking,
} from "@tpl/shared/observability/server-errors"
import { preferredLocale } from "@tpl/shared/locales"

import { pagePath } from "@/lib/i18n"

function renderFailure(request: Request, error: unknown): Response {
  reportServerError(error, {
    method: request.method,
    route: new URL(request.url).pathname,
    surface: "render",
  })

  return new Response("Internal Server Error", {
    headers: { "cache-control": "no-store" },
    status: 500,
  })
}

function homeRedirect(request: Request): Response {
  const url = new URL(request.url)
  const locale = preferredLocale(request.headers.get("accept-language"))

  return new Response(null, {
    status: 302,
    headers: {
      "cache-control": "private, no-store",
      location: `${pagePath("home", locale)}${url.search}`,
      vary: "Accept-Language",
    },
  })
}

export default withErrorTracking("tpl-web", {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === "/") return homeRedirect(request)

    if (new URL(request.url).pathname === ERROR_TUNNEL_PATH) {
      return await serveErrorTunnel(request, env, ctx)
    }

    return await astro
      .fetch(request, env, ctx)
      .catch((error: unknown) => renderFailure(request, error))
  },
} satisfies ExportedHandler<Cloudflare.Env>)
