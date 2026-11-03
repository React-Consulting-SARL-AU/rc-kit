import { Elysia } from "elysia"
import { adminMessageRoutes } from "./routes/admin-messages"
import { devRoutesWithAccounts } from "./routes/dev"
import { healthRoutes } from "./routes/health"
import { messageRoutes } from "./routes/messages"

export function createApi() {
  // workerd forbids `new Function` at request time, which ahead-of-time compilation relies on.
  return new Elysia({ prefix: "/api", aot: false, normalize: "typebox" })
    .use(healthRoutes)
    .use(messageRoutes)
    .use(adminMessageRoutes)
    .use(devRoutesWithAccounts)
}

export type Api = ReturnType<typeof createApi>

export { auth, AUTH_BASE_PATH } from "./lib/auth"
