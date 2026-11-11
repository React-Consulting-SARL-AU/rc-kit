import type { DevConfig } from "./config"

export interface DevSelection {
  targets: string[]
  unknown: string[]
}

/** Names of the hosted targets, comma-separated, for the host's dev script. */
export const DEV_HOSTED_ENV = "RC_DEV_HOSTED"

export type Companions = Readonly<Record<string, readonly string[]>>

export function devTargetNames(dev: DevConfig): string[] {
  return Object.keys(dev.targets)
}

export function devCompanions(dev: DevConfig): Record<string, string[]> {
  return Object.fromEntries(
    devTargetNames(dev).map((name) => {
      const target = dev.targets[name]
      const host = target?.host

      return [name, [...(target?.companions ?? []), ...(host ? [host] : [])]]
    })
  )
}

export interface DevLaunchPlan {
  hosted: string[]
  launched: string[]
}

/**
 * A hosted target runs inside its host's process (one `wrangler dev` for
 * several Workers): the host is launched, the hosted names travel to it.
 */
export function devLaunchPlan(
  dev: DevConfig,
  closure: readonly string[]
): DevLaunchPlan {
  const isHosted = (name: string): boolean => {
    const host = dev.targets[name]?.host

    return host !== undefined && closure.includes(host)
  }

  return {
    hosted: closure.filter(isHosted),
    launched: closure.filter((name) => !isHosted(name)),
  }
}

export function defaultDevSelection(dev: DevConfig): string[] {
  const preset = dev.defaultPreset
    ? dev.presets?.[dev.defaultPreset]
    : undefined

  return [...(preset ?? devTargetNames(dev))]
}

export function resolveDevSelection(
  dev: DevConfig,
  tokens: readonly string[]
): DevSelection {
  const selected = new Set<string>()
  const unknown: string[] = []

  for (const token of tokens) {
    const preset = dev.presets?.[token]

    if (preset) {
      for (const name of preset) {
        selected.add(name)
      }

      continue
    }

    if (Object.hasOwn(dev.targets, token)) {
      selected.add(token)
      continue
    }

    unknown.push(token)
  }

  return { targets: inOrder(devTargetNames(dev), selected), unknown }
}

export function closureOf(
  order: readonly string[],
  companions: Companions,
  selected: readonly string[]
): string[] {
  const closure = new Set<string>()
  const queue = [...selected]

  while (queue.length > 0) {
    const name = queue.shift()

    if (name === undefined || closure.has(name)) {
      continue
    }

    closure.add(name)
    queue.push(...(companions[name] ?? []))
  }

  return inOrder(order, closure)
}

export function inOrder(
  order: readonly string[],
  names: ReadonlySet<string> | readonly string[]
): string[] {
  const set = names instanceof Set ? names : new Set(names)

  return order.filter((name) => set.has(name))
}
