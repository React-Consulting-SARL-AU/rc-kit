import astro from "@astrojs/cloudflare/entrypoints/server"
import {
  ERROR_TUNNEL_PATH,
  serveErrorTunnel,
} from "@tpl/shared/observability/error-tunnel"
import {
  reportServerError,
  withErrorTracking,
} from "@tpl/shared/observability/server-errors"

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

export default withErrorTracking("tpl-web", {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === ERROR_TUNNEL_PATH) {
      return await serveErrorTunnel(request, env, ctx)
    }

    return await astro
      .fetch(request, env, ctx)
      .catch((error: unknown) => renderFailure(request, error))
  },
} satisfies ExportedHandler<Cloudflare.Env>)
