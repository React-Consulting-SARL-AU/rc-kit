import { defineConfig } from "prisma/config"

// D1 has no URL: Prisma only opens the shadow database `scripts/new-migration.ts` builds to diff against.
export default defineConfig({
  datasource: {
    url: process.env.MIGRATIONS_SHADOW_URL ?? "file:./.shadow.sqlite",
  },
  schema: "prisma/schema.prisma",
})
