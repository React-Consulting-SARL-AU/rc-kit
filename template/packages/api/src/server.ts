import { reportServerError } from "@tpl/shared/observability/server-errors"
import { Elysia } from "elysia"
import { adminMessageRoutes } from "./routes/admin-messages"
import { devRoutesWithAccounts } from "./routes/dev"
import { healthRoutes } from "./routes/health"
import { messageRoutes } from "./routes/messages"

export function createApi() {
  // workerd forbids `new Function` at request time, which ahead-of-time compilation relies on.
  return new Elysia({ prefix: "/api", aot: false, normalize: "typebox" })
    .onError(({ code, error, request }) => {
      if (code === "UNKNOWN" || code === "INTERNAL_SERVER_ERROR") {
        reportServerError(error, {
          elysia_code: code,
          method: request.method,
          route: new URL(request.url).pathname,
          surface: "api",
        })
      }
    })
    .use(healthRoutes)
    .use(messageRoutes)
    .use(adminMessageRoutes)
    .use(devRoutesWithAccounts)
}

export type Api = ReturnType<typeof createApi>

export { auth, AUTH_BASE_PATH } from "./lib/auth"
