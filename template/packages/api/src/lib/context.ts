import { scopedPrismaClient } from "@tpl/db/scope"
import { env } from "cloudflare:workers"

/** The client of the current request, created by the admin Worker from the `DB` binding. */
export const prisma = scopedPrismaClient()

export { env }
