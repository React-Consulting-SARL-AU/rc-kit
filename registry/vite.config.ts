import { defineConfig } from "vite-plus"

import { lintOverrides, rcFmt, rcLint } from "../presets/vite-plus.js"

const PUBLISHED = ["public/r/**"]

export default defineConfig({
  fmt: rcFmt({ ignorePatterns: PUBLISHED }),
  lint: rcLint({
    ignorePatterns: PUBLISHED,
    overrides: lintOverrides.map((override) => ({
      ...override,
      files: ["src/ui/**"],
    })),
  }),
})
