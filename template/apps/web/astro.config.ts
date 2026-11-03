import cloudflare from "@astrojs/cloudflare"
import { DEV_PORTS, SITE_ORIGIN } from "@tpl/shared/edge/origins"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "astro/config"

export default defineConfig({
  site: SITE_ORIGIN,
  output: "server",
  session: false,
  adapter: cloudflare({
    imageService: "compile",
    inspectorPort: false,
  }),
  server: { port: DEV_PORTS.web },
  vite: {
    plugins: [tailwindcss()],
    server: { strictPort: true },
  },
})
