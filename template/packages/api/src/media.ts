import { env } from "./lib/context"
import { DEV_INBOX_KEY_PREFIX } from "./lib/dev-tools-contract"

export const MEDIA_PREFIX = "/media/"

/** Serves R2 objects under `/media/*` from the edge cache, R2 on a miss. */
export async function serveMedia(
  request: Request,
  ctx: ExecutionContext
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 })
  }

  const key = decodeURIComponent(
    new URL(request.url).pathname.slice(MEDIA_PREFIX.length)
  )

  if (key.startsWith(DEV_INBOX_KEY_PREFIX)) {
    return new Response("Not Found", { status: 404 })
  }

  // The admin's DOM lib shadows the Workers `CacheStorage`, which alone declares `default`.
  const cache = (caches as unknown as { default: Cache }).default
  const cached = await cache.match(request)
  if (cached) {
    return cached
  }

  const object = await env.MEDIA.get(key)

  if (!object) {
    return new Response("Not Found", { status: 404 })
  }

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set("etag", object.httpEtag)
  headers.set("cache-control", "public, max-age=31536000, immutable")

  const response = new Response(object.body, { headers })
  ctx.waitUntil(cache.put(request, response.clone()))

  return response
}
