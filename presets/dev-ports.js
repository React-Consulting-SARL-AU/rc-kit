const RE_PORT_RANGE = /^(\d+)-(\d+)$/

const RE_PUPITRE_KEY = /^PUPITRE_[A-Z0-9_]+$/

const RE_PUBLIC_URL_KEY =
  /^PUPITRE_(URL|PUBLIC_URL|PROJECT_URL|ROUTE_[A-Z0-9_]+_URL)$/

export function portOf(value) {
  const port = Number(value)

  return value && Number.isInteger(port) && port >= 1024 && port <= 65535
    ? port
    : undefined
}

export function originOf(value) {
  if (!value?.trim()) {
    return undefined
  }

  try {
    return new URL(value.trim()).origin
  } catch {
    return undefined
  }
}

function envKeyOf(label) {
  return label.toUpperCase().replace(/[^A-Z0-9]/g, "_")
}

export function pupitreRoutePort(env, label) {
  return portOf(env[`PUPITRE_ROUTE_${envKeyOf(label)}_PORT`])
}

export function pupitreRouteOrigin(env, label) {
  return originOf(env[`PUPITRE_ROUTE_${envKeyOf(label)}_URL`])
}

export function portRangeOf(value) {
  const match = RE_PORT_RANGE.exec(value?.trim() ?? "")

  if (!match) {
    return undefined
  }

  const first = Number(match[1])
  const last = Number(match[2])

  return Array.from({ length: Math.max(last - first + 1, 0) }, (_, index) => {
    return first + index
  })
}

function consecutivePorts(first, count) {
  return Array.from({ length: count }, (_, index) => first + index)
}

function routeOf(route) {
  if (route === undefined) {
    return undefined
  }

  return typeof route === "string" ? { label: route } : route
}

function allocate(layout, allocation) {
  const ports = new Map()
  const [first] = layout.servers

  for (const server of layout.servers) {
    const route = routeOf(layout.routes?.[server])
    const port = route && pupitreRoutePort(allocation.env, route.label)

    if (port !== undefined) {
      ports.set(server, port)
    }
  }

  if (first !== undefined && !ports.has(first)) {
    ports.set(first, allocation.main)
  }

  for (const server of layout.servers) {
    if (
      !ports.has(server) &&
      routeOf(layout.routes?.[server])?.whenMissing === "main"
    ) {
      ports.set(server, allocation.main)
    }
  }

  const used = new Set(ports.values())
  const free = allocation.range.filter((port) => !used.has(port))
  const rest = layout.servers.filter((server) => !ports.has(server))

  if (free.length < rest.length) {
    const span = allocation.range.length + rest.length - free.length

    throw new Error(
      `La plage de ports ${allocation.rangeLabel} laisse ${free.length} port(s) libre(s) ; les serveurs de dev en demandent ${rest.length}. Élargis la plage à ${span} ports dans l'app Pupitre.`
    )
  }

  rest.forEach((server, index) => ports.set(server, free[index]))

  return Object.fromEntries(ports)
}

/**
 * On Pupitre, a server with a published route takes the route's port, the
 * first server the process's main port (the first of PUPITRE_PORT_RANGE when
 * the range comes alone), and the others the free ports of the range in
 * order. Elsewhere, the project's own defaults.
 */
export function devPortsOf(layout, env) {
  const rangeLabel = env.PUPITRE_PORT_RANGE?.trim()
  const range = portRangeOf(rangeLabel)
  const spare = layout.servers.length * 2

  if (rangeLabel && !range) {
    throw new Error(
      `PUPITRE_PORT_RANGE « ${rangeLabel} » n'a pas la forme <premier>-<dernier>, par exemple 3000-3009.`
    )
  }

  const main = portOf(env.PUPITRE_PORT) ?? range?.[0]

  if (main !== undefined) {
    return allocate(layout, {
      main,
      range: range ?? consecutivePorts(main, spare),
      rangeLabel: rangeLabel ?? `${main}+`,
      env,
    })
  }

  if (typeof layout.defaults !== "number") {
    return layout.defaults
  }

  return allocate(layout, {
    main: layout.defaults,
    range: consecutivePorts(layout.defaults, spare),
    rangeLabel: `${layout.defaults}+`,
    env: {},
  })
}

/** The PUPITRE_* variables, none of them secret, to inject into a bundle whose runtime has no process.env. */
export function pupitreEnvOf(env) {
  return Object.fromEntries(
    Object.entries(env).filter(
      (entry) => RE_PUPITRE_KEY.test(entry[0]) && Boolean(entry[1])
    )
  )
}

/** Hostnames under which Pupitre publishes the project, for a dev server's allowedHosts. */
export function pupitrePublicHosts(env) {
  const hosts = Object.keys(env)
    .filter((key) => RE_PUBLIC_URL_KEY.test(key))
    .map((key) => originOf(env[key]))
    .filter((origin) => Boolean(origin))
    .map((origin) => new URL(origin).hostname)
    .filter(
      (hostname) =>
        hostname !== "localhost" &&
        hostname !== "127.0.0.1" &&
        !hostname.endsWith(".localhost")
    )

  return [...new Set(hosts)].sort()
}

/** process.env where it exists and is filled; a Worker under nodejs_compat has an empty one. */
export function processDevEnv(injected) {
  if (injected && Object.keys(injected).length > 0) {
    return injected
  }

  return typeof process !== "undefined" && process.env ? process.env : {}
}
