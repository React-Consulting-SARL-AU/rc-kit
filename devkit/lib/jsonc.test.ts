import { describe, expect, test } from "bun:test"

import { parseJsonc, stripJsonc } from "./jsonc"

describe("parseJsonc", () => {
  test("drops line and block comments outside strings", () => {
    const source = `{
      // the local level
      "name": "gio-web-local", /* inline */
      "url": "https://example.com/a//b",
      "glob": "/* not a comment */"
    }`

    expect(parseJsonc(source)).toEqual({
      name: "gio-web-local",
      url: "https://example.com/a//b",
      glob: "/* not a comment */",
    })
  })

  test("drops trailing commas, even before a comment", () => {
    expect(
      parseJsonc('{ "a": [1, 2, ], "b": { "c": true, // last\n }, }')
    ).toEqual({
      a: [1, 2],
      b: { c: true },
    })
  })

  test("keeps commas and escaped quotes inside strings", () => {
    expect(parseJsonc('{ "a": "x, }", "b": "say \\"hi\\", ]" }')).toEqual({
      a: "x, }",
      b: 'say "hi", ]',
    })
  })

  test("refuses an unterminated block comment", () => {
    expect(() => stripJsonc('{ /* open "a": 1 }')).toThrow("Unterminated")
  })

  test("reads a real Wrangler config shape", () => {
    const config = parseJsonc<{ env: { production: { name: string } } }>(`{
      "$schema": "node_modules/wrangler/config-schema.json",
      "name": "adv-admin-local",
      "env": {
        // Fabrikam Motors
        "production": { "name": "adv-admin-prod", },
      },
    }`)

    expect(config.env.production.name).toBe("adv-admin-prod")
  })
})
