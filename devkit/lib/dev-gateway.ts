import http, { type IncomingMessage, type ServerResponse } from "node:http"
import net from "node:net"
import type { Duplex } from "node:stream"

const UPSTREAM_HOST = "localhost"
const DEFAULT_ADDRESSES = ["127.0.0.1", "::1"]

export interface DevGatewayTarget {
  upstream: string
  path: string
}

export interface DevGatewayOptions {
  upstreamPorts: Record<string, number>
  resolve: (request: IncomingMessage) => DevGatewayTarget
}

export interface DevGateway {
  onRequest: (request: IncomingMessage, response: ServerResponse) => void
  onUpgrade: (request: IncomingMessage, socket: Duplex, head: Buffer) => void
}

function forwardedHeaders(request: IncomingMessage): http.OutgoingHttpHeaders {
  return {
    ...request.headers,
    "x-forwarded-for": request.socket.remoteAddress ?? "",
    "x-forwarded-host": request.headers.host ?? "",
    "x-forwarded-proto": request.headers["x-forwarded-proto"] ?? "http",
  }
}

export function createDevGateway(options: DevGatewayOptions): DevGateway {
  function portOf(upstream: string): number {
    return options.upstreamPorts[upstream] ?? 0
  }

  function upstreamDown(response: ServerResponse, upstream: string): void {
    if (response.headersSent) {
      response.destroy()

      return
    }

    response.writeHead(502, { "content-type": "text/plain; charset=utf-8" })
    response.end(
      `Le serveur de dev « ${upstream} » ne répond pas sur ${UPSTREAM_HOST}:${portOf(upstream)}.\n` +
        "Il démarre peut-être encore : relance-le avec rc dev, ou vérifie son terminal.\n"
    )
  }

  function onRequest(request: IncomingMessage, response: ServerResponse): void {
    const { upstream, path } = options.resolve(request)

    const proxied = http.request(
      {
        headers: forwardedHeaders(request),
        host: UPSTREAM_HOST,
        method: request.method,
        path,
        port: portOf(upstream),
      },
      (upstreamResponse) => {
        response.writeHead(
          upstreamResponse.statusCode ?? 502,
          upstreamResponse.statusMessage,
          upstreamResponse.headers
        )
        upstreamResponse.pipe(response)
      }
    )

    proxied.on("error", () => upstreamDown(response, upstream))
    request.pipe(proxied)
  }

  function onUpgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer
  ): void {
    const { upstream, path } = options.resolve(request)

    const proxied = net.connect(portOf(upstream), UPSTREAM_HOST, () => {
      const headerLines: string[] = []

      for (let index = 0; index < request.rawHeaders.length; index += 2) {
        headerLines.push(
          `${request.rawHeaders[index]}: ${request.rawHeaders[index + 1]}`
        )
      }

      proxied.write(
        `${request.method} ${path} HTTP/${request.httpVersion}\r\n${headerLines.join("\r\n")}\r\n\r\n`
      )

      if (head.length > 0) {
        proxied.write(head)
      }

      socket.pipe(proxied).pipe(socket)
    })

    proxied.on("error", () => socket.destroy())
    socket.on("error", () => proxied.destroy())
  }

  return { onRequest, onUpgrade }
}

export interface DevGatewayListenOptions {
  gateway: DevGateway
  port: number
  name: string
  addresses?: readonly string[]
}

function listenOn(
  options: DevGatewayListenOptions,
  address: string
): Promise<void> {
  const listener = http.createServer(options.gateway.onRequest)

  listener.on("upgrade", options.gateway.onUpgrade)

  return new Promise((resolve, reject) => {
    listener.once("listening", () => resolve())
    listener.once("error", (error: NodeJS.ErrnoException) => {
      if (address === "::1" && error.code === "EADDRNOTAVAIL") {
        resolve()

        return
      }

      const hint =
        error.code === "EADDRINUSE"
          ? "Le port est déjà pris : une autre session de dev tourne peut-être."
          : error.message

      reject(
        new Error(
          `[${options.name}] impossible d'écouter sur ${address}:${options.port}\n${hint}`
        )
      )
    })
    listener.listen(options.port, address)
  })
}

export async function listenDevGateway(
  options: DevGatewayListenOptions
): Promise<void> {
  try {
    await Promise.all(
      (options.addresses ?? DEFAULT_ADDRESSES).map((address) =>
        listenOn(options, address)
      )
    )
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
