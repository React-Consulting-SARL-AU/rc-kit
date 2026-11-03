import { describe, expect, test } from "bun:test"

import { applyEnvValues, isWritableEnvValue, parseEnvFile } from "./env-file"
import { filterKeys, matchesAny } from "./glob"

const AWKWARD_VALUES = {
  BACKSLASH: "a\\b\\nc",
  DOUBLE_QUOTE: 'pa"ss',
  HASH: "abc#def",
  JWK: '{"crv":"Ed25519","d":"x","kty":"OKP","x":"y"}',
  PLAIN: "postgresql://u:p@host/db?sslmode=require",
  SINGLE_QUOTE: "it's",
  SPACES: "  padded  ",
}

describe("parseEnvFile", () => {
  test("reads the forms dotenv accepts", () => {
    const env = parseEnvFile(
      [
        "# comment",
        "export EXPORTED=1",
        "UNQUOTED=value # trailing comment",
        "SINGLE='a \\n b'",
        'DOUBLE="a\\nb"',
        'HASHED="quoted # not a comment"',
        "EMPTY=",
        "",
      ].join("\n")
    )

    expect(Object.fromEntries(env)).toEqual({
      DOUBLE: "a\nb",
      EMPTY: "",
      EXPORTED: "1",
      HASHED: "quoted # not a comment",
      SINGLE: "a \\n b",
      UNQUOTED: "value",
    })
  })
})

describe("applyEnvValues", () => {
  test("gives back every value it writes, verbatim", () => {
    const written = applyEnvValues("", AWKWARD_VALUES)

    expect(Object.fromEntries(parseEnvFile(written))).toEqual(AWKWARD_VALUES)
  })

  test("rewrites a key in place, keeps comments and appends new keys", () => {
    expect(
      applyEnvValues("# header\nA=old\nB=keep", { A: "new", C: "added" })
    ).toBe('# header\nA="new"\nB=keep\nC="added"')
  })

  test("appends before the final newline", () => {
    expect(
      applyEnvValues("# secrets\nA=old\nB=keep\n", { A: "new", C: "added" })
    ).toBe('# secrets\nA="new"\nB=keep\nC="added"\n')
  })

  test("writes a fresh file with a trailing newline", () => {
    expect(applyEnvValues("", { A: "1" })).toBe('A="1"\n')
  })

  test("leaves a key that already holds a value alone when asked to", () => {
    const next = applyEnvValues("A=set\nB=\n", { A: "x", B: "y", C: "z" }, true)

    expect(next).toBe('A=set\nB="y"\nC="z"\n')
  })

  test("refuses a value it could not write back verbatim", () => {
    expect(() => applyEnvValues("", { KEY: "line\nbreak" })).toThrow("KEY")
    expect(isWritableEnvValue("line\nbreak")).toBe(false)
    expect(isWritableEnvValue("`'\"")).toBe(false)
    expect(isWritableEnvValue('it\'s "quoted"')).toBe(true)
  })
})

describe("filterKeys", () => {
  const values = { PUBLIC_SITE_KEY: "a", SECRET: "b", PUBLIC_TURNSTILE: "c" }

  test("keeps every key without patterns", () => {
    expect(filterKeys(values)).toEqual(values)
  })

  test("applies include then exclude globs", () => {
    expect(filterKeys(values, ["PUBLIC_*"])).toEqual({
      PUBLIC_SITE_KEY: "a",
      PUBLIC_TURNSTILE: "c",
    })
    expect(filterKeys(values, undefined, ["PUBLIC_*"])).toEqual({ SECRET: "b" })
    expect(filterKeys(values, ["PUBLIC_*"], ["*TURNSTILE"])).toEqual({
      PUBLIC_SITE_KEY: "a",
    })
  })

  test("matches globs literally apart from * and ?", () => {
    expect(matchesAny("A.B", ["A.B"])).toBe(true)
    expect(matchesAny("AXB", ["A.B"])).toBe(false)
    expect(matchesAny("KEY_1", ["KEY_?"])).toBe(true)
  })
})
