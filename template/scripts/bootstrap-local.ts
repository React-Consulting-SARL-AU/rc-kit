import { existsSync, writeFileSync } from "node:fs"
import path from "node:path"
import { DEV_ADMIN_ORIGIN, DEV_SITE_ORIGIN } from "@tpl/shared/edge/origins"
import { TURNSTILE_TEST_SECRET_KEY } from "@tpl/shared/edge/turnstile"

const ROOT = path.resolve(import.meta.dir, "..")
const ADMIN_DEV_VARS = path.join(ROOT, "apps/admin/.dev.vars")

function randomSecret(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString(
    "base64"
  )
}

function run(script: string): void {
  const result = Bun.spawnSync(["bun", "run", script], {
    cwd: ROOT,
    stdio: ["inherit", "inherit", "inherit"],
  })

  if (result.exitCode !== 0) {
    process.exit(result.exitCode)
  }
}

if (existsSync(ADMIN_DEV_VARS)) {
  console.log("apps/admin/.dev.vars already exists, left untouched.")
} else {
  writeFileSync(
    ADMIN_DEV_VARS,
    `BETTER_AUTH_SECRET=${randomSecret()}\nTURNSTILE_SECRET_KEY=${TURNSTILE_TEST_SECRET_KEY}\n`
  )
  console.log("Wrote apps/admin/.dev.vars")
}

for (const script of ["db:generate", "db:migrate", "db:seed"]) {
  run(script)
}

console.log(
  `\nReady: bun dev, then open ${DEV_SITE_ORIGIN} and ${DEV_ADMIN_ORIGIN}`
)
