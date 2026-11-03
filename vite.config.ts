import { defineConfig } from "vite-plus"

import { rcFmt, rcLint, staged } from "./presets/vite-plus.js"

const OWN_CONFIGS = ["registry/**", "template/**"]

export default defineConfig({
  staged,
  fmt: rcFmt({ ignorePatterns: OWN_CONFIGS }),
  lint: rcLint({ ignorePatterns: OWN_CONFIGS }),
})
