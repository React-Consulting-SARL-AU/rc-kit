import { expandEnvTemplate } from "./env-template"
import { emitKeypressEvents } from "node:readline"
import type { ReadStream } from "node:tty"

import type { DevConfig } from "./config"
import { closureOf, devCompanions, devTargetNames, inOrder } from "./dev"

export interface MenuItem {
  name: string
  label: string
  url?: string
}

export interface MenuPreset {
  name: string
  targets: string[]
}

export interface MenuModel {
  title: string
  items: MenuItem[]
  presets: MenuPreset[]
  companions: Record<string, string[]>
}

export interface MenuState {
  cursor: number
  selected: string[]
  message?: string
}

export interface MenuKey {
  name?: string
  ctrl?: boolean
  sequence?: string
}

export interface MenuKeyResult {
  state: MenuState
  outcome?: "start" | "quit"
}

export function menuModelOf(title: string, dev: DevConfig): MenuModel {
  return {
    title,
    items: devTargetNames(dev).map((name) => ({
      name,
      label: dev.targets[name]?.label ?? name,
      url: dev.targets[name]?.url
        ? expandEnvTemplate(dev.targets[name].url)
        : undefined,
    })),
    presets: Object.entries(dev.presets ?? {}).map(([name, targets]) => ({
      name,
      targets,
    })),
    companions: devCompanions(dev),
  }
}

function order(model: MenuModel): string[] {
  return model.items.map((item) => item.name)
}

export function startedBy(
  model: MenuModel,
  selected: readonly string[]
): string[] {
  return closureOf(order(model), model.companions, selected)
}

function withState(state: MenuState, changes: Partial<MenuState>): MenuState {
  return { ...state, message: undefined, ...changes }
}

function toggleCurrent(model: MenuModel, state: MenuState): MenuState {
  const name = model.items[state.cursor]?.name

  if (!name) {
    return state
  }

  const selected = state.selected.includes(name)
    ? state.selected.filter((item) => item !== name)
    : inOrder(order(model), [...state.selected, name])

  return withState(state, { selected })
}

function toggleAll(model: MenuModel, state: MenuState): MenuState {
  const everything = order(model)
  const allSelected = everything.every((name) => state.selected.includes(name))

  return withState(state, { selected: allSelected ? [] : everything })
}

function applyPreset(
  model: MenuModel,
  state: MenuState,
  index: number
): MenuState {
  const preset = model.presets[index]

  if (!preset) {
    return state
  }

  return withState(state, { selected: inOrder(order(model), preset.targets) })
}

function moveCursor(
  model: MenuModel,
  state: MenuState,
  step: number
): MenuState {
  const count = model.items.length

  return withState(state, { cursor: (state.cursor + step + count) % count })
}

export function reduceMenuKey(
  model: MenuModel,
  state: MenuState,
  key: MenuKey
): MenuKeyResult {
  if (
    (key.ctrl && key.name === "c") ||
    key.name === "q" ||
    key.name === "escape"
  ) {
    return { state, outcome: "quit" }
  }

  if (key.name === "up") {
    return { state: moveCursor(model, state, -1) }
  }

  if (key.name === "down") {
    return { state: moveCursor(model, state, 1) }
  }

  if (key.name === "space") {
    return { state: toggleCurrent(model, state) }
  }

  if (key.name === "a") {
    return { state: toggleAll(model, state) }
  }

  if (key.name === "return" || key.name === "enter") {
    if (state.selected.length === 0) {
      return {
        state: withState(state, {
          message: "Sélectionne au moins un service.",
        }),
      }
    }

    return { state, outcome: "start" }
  }

  if (/^[1-9]$/.test(key.sequence ?? "")) {
    return { state: applyPreset(model, state, Number(key.sequence) - 1) }
  }

  return { state }
}

const CODES = {
  bold: "1",
  dim: "2",
  red: "31",
  green: "32",
  yellow: "33",
  cyan: "36",
} as const

type Style = keyof typeof CODES

function paint(text: string, style: Style, color: boolean): string {
  return color ? `\x1b[${CODES[style]}m${text}\x1b[0m` : text
}

function itemRow(
  item: MenuItem,
  state: MenuState,
  focused: boolean,
  width: number,
  color: boolean
): string {
  const pointer = focused ? paint("❯", "cyan", color) : " "
  const box = state.selected.includes(item.name)
    ? paint("◉", "green", color)
    : paint("○", "dim", color)
  const padded = item.label.padEnd(width)
  const label = focused ? paint(padded, "bold", color) : padded
  const url = item.url ? paint(item.url, "dim", color) : ""

  return `  ${pointer} ${box} ${label}  ${paint(item.name, "dim", color)}  ${url}`.trimEnd()
}

function presetLine(model: MenuModel, color: boolean): string {
  if (model.presets.length === 0) {
    return `  ${paint("Préréglages", "dim", color)}  ${paint("aucun", "dim", color)}`
  }

  const separator = paint("  ·  ", "dim", color)
  const presets = model.presets.map(
    (preset, index) =>
      `${paint(String(index + 1), "bold", color)} ${preset.name}`
  )

  return `  ${paint("Préréglages", "dim", color)}  ${presets.join(separator)}`
}

function summaryLine(
  model: MenuModel,
  state: MenuState,
  color: boolean
): string {
  if (state.selected.length === 0) {
    return `  ${paint("Aucun service sélectionné.", "yellow", color)}`
  }

  const started = startedBy(model, state.selected)
  const extra = started.filter((name) => !state.selected.includes(name))
  const count = paint(
    `${started.length} service${started.length > 1 ? "s" : ""}`,
    "bold",
    color
  )
  const also = extra.length > 0 ? ` · démarrent aussi ${extra.join(", ")}` : ""

  return `  ${count}${also}`
}

const HINTS =
  "↑↓ déplacer · espace cocher · a tout · 1-9 préréglage · entrée lancer · q quitter"

export function renderDevMenu(
  model: MenuModel,
  state: MenuState,
  color: boolean
): string[] {
  const width = Math.max(...model.items.map((item) => item.label.length))
  const rows = model.items.map((item, index) =>
    itemRow(item, state, index === state.cursor, width, color)
  )

  return [
    `  ${paint(model.title, "bold", color)}`,
    "",
    `  ${paint("Services", "dim", color)}`,
    ...rows,
    "",
    presetLine(model, color),
    "",
    summaryLine(model, state, color),
    state.message
      ? `  ${paint(state.message, "red", color)}`
      : `  ${paint(HINTS, "dim", color)}`,
  ]
}

const HIDE_CURSOR = "\x1b[?25l"
const SHOW_CURSOR = "\x1b[?25h"

function eraseLines(count: number): string {
  return count > 0 ? `\x1b[${count}A\x1b[J` : ""
}

export interface DevMenuOptions {
  model: MenuModel
  initialSelected: string[]
  input?: ReadStream
  output?: NodeJS.WriteStream
}

export function runDevMenu(
  options: DevMenuOptions
): Promise<string[] | undefined> {
  const input = options.input ?? (process.stdin as ReadStream)
  const output = options.output ?? process.stdout
  const color = Boolean(output.isTTY) && !process.env.NO_COLOR

  return new Promise((resolve) => {
    let state: MenuState = { cursor: 0, selected: options.initialSelected }
    let drawnLines = 0

    function draw(): void {
      const lines = renderDevMenu(options.model, state, color)

      output.write(`${eraseLines(drawnLines)}${lines.join("\n")}\n`)
      drawnLines = lines.length
    }

    function finish(selected: string[] | undefined): void {
      input.off("keypress", onKeypress)
      input.setRawMode(false)
      input.pause()
      output.write(`${eraseLines(drawnLines)}${SHOW_CURSOR}`)
      resolve(selected)
    }

    function onKeypress(sequence: string, key: MenuKey | undefined): void {
      const result = reduceMenuKey(options.model, state, {
        ...key,
        sequence: key?.sequence ?? sequence,
      })

      state = result.state

      if (result.outcome === "start") {
        finish(inOrder(order(options.model), state.selected))

        return
      }

      if (result.outcome === "quit") {
        finish(undefined)

        return
      }

      draw()
    }

    emitKeypressEvents(input)
    input.setRawMode(true)
    input.resume()
    input.on("keypress", onKeypress)
    output.write(HIDE_CURSOR)
    draw()
  })
}
