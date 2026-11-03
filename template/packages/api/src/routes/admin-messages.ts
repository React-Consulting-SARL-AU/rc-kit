import type { TMessageSummary } from "@tpl/shared/messages"
import { Elysia } from "elysia"
import { authGuard } from "../lib/auth-guard"
import { prisma } from "../lib/context"

const PAGE_SIZE = 200

export const adminMessageRoutes = new Elysia({ prefix: "/admin/messages" })
  .use(authGuard)
  .guard({ authenticated: true })
  .get("/", async (): Promise<TMessageSummary[]> => {
    const rows = await prisma.message.findMany({
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
    })

    return rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    }))
  })
