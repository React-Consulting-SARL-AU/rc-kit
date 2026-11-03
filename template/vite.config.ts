import { rcFmt, rcLint, staged } from "@rc/kit/vite-plus"
import { defineConfig } from "vite-plus"

export default defineConfig({
  staged,
  fmt: rcFmt(),
  lint: rcLint(),
})
