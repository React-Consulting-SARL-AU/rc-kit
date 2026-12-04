import path from "node:path"
import { fileURLToPath } from "node:url"
import { cloudflare } from "@cloudflare/vite-plugin"
import { DEV_PORTS } from "@tpl/shared/edge/origins"
import {
  TURNSTILE_SITE_KEY,
  TURNSTILE_TEST_SITE_KEY,
} from "@tpl/shared/edge/turnstile"
import tailwindcss from "@tailwindcss/vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite-plus"
import { resolveBuildCommitSha } from "../../scripts/build-commit-sha"
import { readDeployedPublicEnv } from "../../scripts/deployed-public-env"

const ADMIN_DIR = fileURLToPath(new URL(".", import.meta.url))

// Found only on the first render, they would make Vite re-optimize mid-request and serve a 500 once.
const EAGER_DEPS = ["@base-ui/react/tooltip"]

function deployedPublicDefines(command: string): Record<string, string> {
  const publicEnv =
    command === "serve" ? {} : readDeployedPublicEnv(ADMIN_DIR, "VITE_")

  return Object.fromEntries(
    Object.entries(publicEnv).map(([key, value]) => [
      `import.meta.env.${key}`,
      JSON.stringify(value),
    ])
  )
}

export default defineConfig(({ command }) => ({
  define: {
    ...deployedPublicDefines(command),
    __RC_BUILD_SHA__: JSON.stringify(resolveBuildCommitSha()),
    "import.meta.env.VITE_TURNSTILE_SITE_KEY": JSON.stringify(
      command === "serve" ? TURNSTILE_TEST_SITE_KEY : TURNSTILE_SITE_KEY
    ),
  },
  optimizeDeps: { include: EAGER_DEPS },
  environments: {
    ssr: { optimizeDeps: { include: EAGER_DEPS } },
  },
  build: {
    minify: "oxc",
    sourcemap: "hidden",
  },
  plugins: [
    cloudflare({
      inspectorPort: false,
      viteEnvironment: { name: "ssr" },
    }),
    tanstackStart(),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: [{ find: "@", replacement: path.join(ADMIN_DIR, "src") }],
  },
  server: {
    // The web Worker's service-binding requests carry this placeholder host.
    allowedHosts: ["api.internal"],
    port: DEV_PORTS.admin,
    strictPort: true,
  },
}))
