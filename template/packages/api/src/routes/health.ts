import { Elysia } from "elysia"
import { env } from "../lib/context"

export const healthRoutes = new Elysia().get("/health", () => ({
  ok: true,
  environment: env.ENVIRONMENT,
}))
