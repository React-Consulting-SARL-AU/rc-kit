// Node loads this file natively for the Vite and Astro configs: it imports only plain JavaScript.
import {
  devPortsOf,
  processDevEnv,
  pupitreRouteOrigin,
} from "@react-consulting/rc-kit/dev-ports"

export const PRODUCTION_ZONE = "example.com"

export const SITE_ORIGIN = `https://www.${PRODUCTION_ZONE}`
export const ADMIN_ORIGIN = `https://admin.${PRODUCTION_ZONE}`

const DEV_ENV = processDevEnv()

export const DEV_PORTS = devPortsOf(
  {
    servers: ["web", "admin"],
    routes: { web: "web", admin: "admin" },
    defaults: { web: 4321, admin: 3000 },
  },
  DEV_ENV
)

export const DEV_SITE_ORIGIN =
  pupitreRouteOrigin(DEV_ENV, "web") ?? `http://localhost:${DEV_PORTS.web}`
export const DEV_ADMIN_ORIGIN =
  pupitreRouteOrigin(DEV_ENV, "admin") ?? `http://localhost:${DEV_PORTS.admin}`

export function publicOrigins(isDev: boolean) {
  return isDev
    ? { site: DEV_SITE_ORIGIN, admin: DEV_ADMIN_ORIGIN }
    : { site: SITE_ORIGIN, admin: ADMIN_ORIGIN }
}
