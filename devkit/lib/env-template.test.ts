import { describe, expect, test } from "bun:test"
import { expandEnvTemplate } from "./env-template"

describe("expandEnvTemplate", () => {
  test("reads a variable and falls back on its default", () => {
    const template = "http://app.localhost:${PUPITRE_ROUTE_APP_PORT:-3001}"

    expect(
      expandEnvTemplate(template, { PUPITRE_ROUTE_APP_PORT: "3211" })
    ).toBe("http://app.localhost:3211")
    expect(expandEnvTemplate(template, {})).toBe("http://app.localhost:3001")
    expect(expandEnvTemplate(template, { PUPITRE_ROUTE_APP_PORT: "" })).toBe(
      "http://app.localhost:3001"
    )
  })

  test("a whole address can come from a variable", () => {
    expect(
      expandEnvTemplate("${PUPITRE_ROUTE_WEB_URL:-http://localhost:4321}", {
        PUPITRE_ROUTE_WEB_URL: "https://site.example.dev",
      })
    ).toBe("https://site.example.dev")
  })

  test("text without a variable is left as is", () => {
    expect(expandEnvTemplate("http://localhost:3000", {})).toBe(
      "http://localhost:3000"
    )
  })
})
