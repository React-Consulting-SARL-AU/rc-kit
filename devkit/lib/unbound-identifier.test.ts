import { describe, expect, test } from "bun:test"

import { findUnboundReferences } from "./unbound-identifier"

function unboundSnippets(source: string): string[] {
  return findUnboundReferences(source, "React").map(
    (reference) => reference.snippet
  )
}

describe("findUnboundReferences", () => {
  test("reports a classic JSX call with nothing binding React", () => {
    const source = [
      'import { createElement } from "react"',
      "export function Html({ children }) {",
      '  return /* @__PURE__ */ React.createElement("html", null, children)',
      "}",
      "export const fragment = () => React.Fragment",
    ].join("\n")
    const snippets = unboundSnippets(source)

    expect(snippets).toHaveLength(2)
    expect(snippets[0]).toContain('React.createElement("html"')
    expect(snippets[1]).toContain("React.Fragment")
  })

  test("ignores strings, comments, templates, regexes, property names and typeof probes", () => {
    const source = [
      'export const message = "React.Children.only expected a single React element"',
      "// React.createElement in a comment",
      "/* React.createElement in a block comment */",
      "export const template = `uses React.createElement ${1}`",
      "export const pattern = /React\\.createElement/",
      "export const value = runtime.React.createElement",
      "export const record = { React: 1, get React() { return 2 } }",
      "export class Holder { React = 1; React2() {} }",
      "export const { React: renamed } = record",
      'if (typeof React !== "undefined") { console.log(1) }',
    ].join("\n")

    expect(unboundSnippets(source)).toEqual([])
  })

  test("accepts every way a bundle binds React", () => {
    const imported = [
      'import React from "react"',
      "export const a = React.createElement('a')",
    ].join("\n")
    const scoped = [
      "var React = require_react()",
      "export function a(React) { return React.createElement('a') }",
      "export const b = ({ React }) => React.Fragment",
      "export function c() { if (x) { var React = load() } return React.memo }",
      "try {} catch (React) { React.lazy }",
      "for (const React of list) React.memo",
      "export const d = React.createElement('b')",
    ].join("\n")

    expect(unboundSnippets(imported)).toEqual([])
    expect(unboundSnippets(scoped)).toEqual([])
    expect(
      unboundSnippets("class React {} export const n = React.name")
    ).toEqual([])
  })

  test("a binding in a sibling scope does not cover the reference", () => {
    const source = [
      "export function a() { const React = load(); return React.memo }",
      "export function b() { return React.createElement('b') }",
    ].join("\n")
    const snippets = unboundSnippets(source)

    expect(snippets).toHaveLength(1)
    expect(snippets[0]).toContain('React.createElement("b")')
  })

  test("an initializer or shorthand that reads React is a reference", () => {
    const source = [
      "export var runtime = React",
      "export function f(a = React.version) { return a }",
      "export const o = { React }",
    ].join("\n")

    expect(unboundSnippets(source)).toHaveLength(3)
  })
})
