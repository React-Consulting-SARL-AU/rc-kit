import { serveMedia } from "@tpl/api/media"
import { createD1PrismaClient } from "@tpl/db/d1"
import { withPrismaClient } from "@tpl/db/scope"
import {
  ERROR_TUNNEL_PATH,
  serveErrorTunnel,
} from "@tpl/shared/observability/error-tunnel"
import {
  reportServerError,
  withErrorTracking,
} from "@tpl/shared/observability/server-errors"
import serverEntry from "@tanstack/react-start/server-entry"
import { withSecurityHeaders } from "./lib/security-headers"

type TApp = { handle: (request: Request) => Promise<Response> }

let app: TApp | undefined

async function loadApi(): Promise<TApp> {
  if (!app) {
    const { createApi } = await import("@tpl/api/server")
    app = createApi()
  }

  return app
}

function isAuthPath(pathname: string): boolean {
  return pathname === "/api/auth" || pathname.startsWith("/api/auth/")
}

function failureResponse(request: Request, error: unknown): Response {
  const { pathname } = new URL(request.url)

  reportServerError(error, {
    method: request.method,
    route: pathname,
    surface: pathname.startsWith("/api/") ? "api" : "render",
  })

  return new Response("Internal Server Error", {
    headers: { "cache-control": "no-store" },
    status: 500,
  })
}

async function route(
  request: Request,
  env: Cloudflare.Env,
  ctx: ExecutionContext
): Promise<Response> {
  const { pathname } = new URL(request.url)

  if (pathname === ERROR_TUNNEL_PATH) {
    return await serveErrorTunnel(request, env, ctx)
  }

  if (pathname.startsWith("/media/")) {
    return await serveMedia(request, ctx)
  }

  if (isAuthPath(pathname)) {
    const { auth } = await import("@tpl/api/server")
    return await auth().handler(request)
  }

  if (pathname.startsWith("/api/")) {
    return await (await loadApi()).handle(request)
  }

  return await serverEntry.fetch(request)
}

export default withErrorTracking("tpl-admin", {
  async fetch(request, env, ctx) {
    const response = withSecurityHeaders(
      await withPrismaClient(createD1PrismaClient(env.DB), () =>
        route(request, env, ctx)
      ).catch((error: unknown) => failureResponse(request, error))
    )

    if (!new URL(request.url).pathname.startsWith("/media/")) {
      response.headers.set("x-robots-tag", "noindex, nofollow")
    }

    return response
  },
} satisfies ExportedHandler<Cloudflare.Env>)
