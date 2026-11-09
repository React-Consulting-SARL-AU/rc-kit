import { join, posix } from "node:path"

const PORT = Number(process.env.RC_REGISTRY_PORT ?? 4873)
const ROOT = join(import.meta.dir, "public")

/** Serves public/r on localhost so `@rc/<item>` resolves while rc-kit has no published URL. */
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  async fetch(request) {
    const path = posix.normalize(new URL(request.url).pathname)
    const file = Bun.file(join(ROOT, path))

    if (!path.startsWith("/r/") || !(await file.exists())) {
      return new Response("Not Found", { status: 404 })
    }

    return new Response(file, {
      headers: {
        "cache-control": "no-store",
        "content-type": "application/json",
      },
    })
  },
})

console.log(
  `@rc registry → http://${server.hostname}:${server.port}/r/{name}.json`
)
