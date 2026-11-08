import { afterEach, describe, expect, test } from "bun:test"
import http from "node:http"
import net from "node:net"
import type { AddressInfo } from "node:net"

import { createDevGateway, type DevGatewayTarget } from "./dev-gateway"

const closers: (() => void)[] = []

afterEach(() => {
  for (const close of closers.splice(0)) {
    close()
  }
})

function listen(server: net.Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      closers.push(() => server.close())
      resolve((server.address() as AddressInfo).port)
    })
  })
}

async function startUpstream(name: string): Promise<number> {
  const server = http.createServer((request, response) => {
    response.setHeader("content-type", "text/plain")
    response.end(
      `${name} ${request.url} ${request.headers["x-forwarded-host"]}`
    )
  })

  server.on("upgrade", (request, socket) => {
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n"
    )
    socket.write(`${name} ${request.url}`)
    socket.end()
  })

  return listen(server)
}

function resolveByPrefix(request: { url?: string }): DevGatewayTarget {
  const url = request.url ?? "/"

  if (url.startsWith("/api/")) {
    return { upstream: "api", path: url }
  }

  if (url.startsWith("/socket/")) {
    return { upstream: "socket", path: url.slice("/socket".length) || "/" }
  }

  return { upstream: "app", path: url }
}

async function startGateway(): Promise<number> {
  const gateway = createDevGateway({
    resolve: resolveByPrefix,
    upstreamPorts: {
      api: await startUpstream("api"),
      app: await startUpstream("app"),
      socket: await startUpstream("socket"),
    },
  })
  const server = http.createServer(gateway.onRequest)

  server.on("upgrade", gateway.onUpgrade)

  return listen(server)
}

describe("dev gateway", () => {
  test("sends each request to the upstream the resolver names, with its path", async () => {
    const port = await startGateway()
    const get = (path: string) =>
      fetch(`http://127.0.0.1:${port}${path}`).then((response) =>
        response.text()
      )

    expect(await get("/")).toStartWith("app /")
    expect(await get("/api/v1/health")).toStartWith("api /api/v1/health")
    expect(await get("/socket/connect?x=1")).toStartWith("socket /connect?x=1")
  })

  test("forwards the original host", async () => {
    const port = await startGateway()
    const response = await fetch(`http://127.0.0.1:${port}/api/x`, {
      headers: { host: "app.example.localhost:3201" },
    })

    expect(await response.text()).toEndWith("app.example.localhost:3201")
  })

  test("pipes WebSocket upgrades to the resolved upstream", async () => {
    const port = await startGateway()
    const received = await new Promise<string>((resolve) => {
      const socket = net.connect(port, "127.0.0.1", () => {
        socket.write(
          "GET /socket/hmr HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n"
        )
      })
      let data = ""

      socket.on("data", (chunk) => {
        data += chunk.toString()
      })
      socket.on("close", () => resolve(data))
    })

    expect(received).toContain("101 Switching Protocols")
    expect(received).toEndWith("socket /hmr")
  })

  test("answers 502 with the upstream name when it is down", async () => {
    const gateway = createDevGateway({
      resolve: () => ({ upstream: "api", path: "/" }),
      upstreamPorts: { api: 1 },
    })
    const server = http.createServer(gateway.onRequest)
    const port = await listen(server)
    const response = await fetch(`http://127.0.0.1:${port}/`)

    expect(response.status).toBe(502)
    expect(await response.text()).toContain("« api »")
  })
})
