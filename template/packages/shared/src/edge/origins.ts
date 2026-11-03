// Node loads this file natively for the Vite and Astro configs, so it imports nothing.

export const PRODUCTION_ZONE = "example.com"

export const SITE_ORIGIN = `https://www.${PRODUCTION_ZONE}`
export const ADMIN_ORIGIN = `https://admin.${PRODUCTION_ZONE}`

export const DEV_PORTS = {
  web: 4321,
  admin: 3000,
} as const

export const DEV_SITE_ORIGIN = `http://localhost:${DEV_PORTS.web}`
export const DEV_ADMIN_ORIGIN = `http://localhost:${DEV_PORTS.admin}`

export function publicOrigins(isDev: boolean) {
  return isDev
    ? { site: DEV_SITE_ORIGIN, admin: DEV_ADMIN_ORIGIN }
    : { site: SITE_ORIGIN, admin: ADMIN_ORIGIN }
}
