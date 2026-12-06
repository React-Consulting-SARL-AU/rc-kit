import { rcFmt, rcLint, staged } from "@react-consulting/kit/vite-plus"
import { defineConfig } from "vite-plus"

export default defineConfig({
  staged,
  fmt: rcFmt(),
  lint: rcLint(),
})
