import { describe, expect, test } from "bun:test"

import type { DevConfig } from "./config"
import {
  type MenuModel,
  type MenuState,
  menuModelOf,
  reduceMenuKey,
  renderDevMenu,
  startedBy,
} from "./dev-menu"

const DEV: DevConfig = {
  targets: {
    site: {
      path: "apps/site",
      label: "Vitrine",
      url: "http://site.localhost:3200",
    },
    app: {
      path: "apps/app",
      label: "Application",
      url: "http://app.localhost:3201",
      companions: ["api"],
    },
    api: { path: "apps/api", label: "API" },
  },
  presets: { web: ["site", "app", "api"], core: ["app", "api"] },
}

const MODEL: MenuModel = menuModelOf("demo · dev", DEV)
const EMPTY: MenuState = { cursor: 0, selected: [] }

function press(
  state: MenuState,
  key: Parameters<typeof reduceMenuKey>[2]
): MenuState {
  return reduceMenuKey(MODEL, state, key).state
}

describe("menu keys", () => {
  test("moves the cursor and wraps around", () => {
    const down = press(EMPTY, { name: "down" })
    const wrapped = press(press(down, { name: "down" }), { name: "down" })

    expect(down.cursor).toBe(1)
    expect(wrapped.cursor).toBe(0)
    expect(press(EMPTY, { name: "up" }).cursor).toBe(2)
  })

  test("toggles the focused target with space and every target with a", () => {
    const first = press(EMPTY, { name: "space" })

    expect(first.selected).toEqual(["site"])
    expect(press(first, { name: "space" }).selected).toEqual([])
    expect(press(EMPTY, { name: "a" }).selected).toEqual(["site", "app", "api"])
    expect(press(press(EMPTY, { name: "a" }), { name: "a" }).selected).toEqual(
      []
    )
  })

  test("applies a preset from its digit", () => {
    expect(press(EMPTY, { name: "2", sequence: "2" }).selected).toEqual([
      "app",
      "api",
    ])
    expect(press(EMPTY, { name: "9", sequence: "9" }).selected).toEqual([])
  })

  test("refuses to start an empty selection and explains why", () => {
    const result = reduceMenuKey(MODEL, EMPTY, { name: "return" })

    expect(result.outcome).toBeUndefined()
    expect(result.state.message).toContain("Sélectionne")
  })

  test("starts a selection on enter and quits on q, escape or ctrl+c", () => {
    const selected = { cursor: 0, selected: ["app"] }

    expect(reduceMenuKey(MODEL, selected, { name: "enter" }).outcome).toBe(
      "start"
    )
    expect(reduceMenuKey(MODEL, selected, { name: "q" }).outcome).toBe("quit")
    expect(reduceMenuKey(MODEL, selected, { name: "escape" }).outcome).toBe(
      "quit"
    )
    expect(
      reduceMenuKey(MODEL, selected, { name: "c", ctrl: true }).outcome
    ).toBe("quit")
  })
})

describe("menu rendering", () => {
  test("shows the labels, urls, presets and what a selection pulls in", () => {
    const lines = renderDevMenu(MODEL, { cursor: 1, selected: ["app"] }, false)
    const text = lines.join("\n")

    expect(text).toContain("demo · dev")
    expect(text).toContain("❯ ◉ Application")
    expect(text).toContain("http://app.localhost:3201")
    expect(text).toContain("○ Vitrine")
    expect(text).toContain("1 web  ·  2 core")
    expect(text).toContain("2 services · démarrent aussi api")
  })

  test("paints with ANSI only when asked", () => {
    expect(renderDevMenu(MODEL, EMPTY, false).join("\n")).not.toContain("\x1b[")
    expect(renderDevMenu(MODEL, EMPTY, true).join("\n")).toContain("\x1b[")
  })

  test("lists the services a selection starts, companions included", () => {
    expect(startedBy(MODEL, ["app"])).toEqual(["app", "api"])
  })
})
