import { serveMedia } from "@tpl/api/media"
import { createD1PrismaClient } from "@tpl/db/d1"
import { withPrismaClient } from "@tpl/db/scope"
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

async function route(
  request: Request,
  ctx: ExecutionContext
): Promise<Response> {
  const { pathname } = new URL(request.url)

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

export default {
  async fetch(request, env, ctx) {
    const response = withSecurityHeaders(
      await withPrismaClient(createD1PrismaClient(env.DB), () =>
        route(request, ctx)
      )
    )

    if (!new URL(request.url).pathname.startsWith("/media/")) {
      response.headers.set("x-robots-tag", "noindex, nofollow")
    }

    return response
  },
} satisfies ExportedHandler<Cloudflare.Env>
