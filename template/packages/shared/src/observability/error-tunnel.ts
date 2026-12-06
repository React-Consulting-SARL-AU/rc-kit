import { handleErrorTunnel } from "@react-consulting/rc-kit/observability/tunnel"

export { ERROR_TUNNEL_PATH } from "@react-consulting/rc-kit/observability/tunnel"

interface TErrorTunnelEnv {
  ENVIRONMENT?: string
  SENTRY_TUNNEL_DSNS?: string
}

export function serveErrorTunnel(
  request: Request,
  env: TErrorTunnelEnv,
  ctx: { waitUntil: (promise: Promise<unknown>) => void }
): Promise<Response> {
  return handleErrorTunnel(request, {
    allowedDsns: env.SENTRY_TUNNEL_DSNS,
    enabled: env.ENVIRONMENT === "production",
    waitUntil: (promise) => ctx.waitUntil(promise),
  })
}
