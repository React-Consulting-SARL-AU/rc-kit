import { fileURLToPath } from "node:url"
import cloudflare from "@astrojs/cloudflare"
import { DEV_PORTS, SITE_ORIGIN } from "@tpl/shared/edge/origins"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, envField } from "astro/config"
import { resolveBuildCommitSha } from "../../scripts/build-commit-sha"
import { readDeployedPublicEnv } from "../../scripts/deployed-public-env"

const isBuild = process.argv.includes("build")
const deployedPublicEnv = isBuild
  ? readDeployedPublicEnv(
      fileURLToPath(new URL(".", import.meta.url)),
      "PUBLIC_"
    )
  : {}

export default defineConfig({
  site: SITE_ORIGIN,
  output: "server",
  session: false,
  adapter: cloudflare({
    imageService: "compile",
    inspectorPort: false,
  }),
  env: {
    schema: {
      PUBLIC_SENTRY_DSN: envField.string({
        context: "client",
        access: "public",
        optional: true,
        default: deployedPublicEnv.PUBLIC_SENTRY_DSN,
      }),
    },
  },
  server: { port: DEV_PORTS.web },
  vite: {
    plugins: [tailwindcss()],
    build: { sourcemap: "hidden" },
    define: {
      __RC_BUILD_SHA__: JSON.stringify(resolveBuildCommitSha()),
    },
    server: { strictPort: true },
  },
})
