export interface ParsedArgs {
  positionals: string[]
  flags: Record<string, string | true>
}

export function parseArgs(
  argv: string[],
  valueFlags: readonly string[]
): ParsedArgs {
  const positionals: string[] = []
  const flags: Record<string, string | true> = {}

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? ""

    if (arg === "-h") {
      flags.help = true
      continue
    }

    if (!arg.startsWith("--")) {
      positionals.push(arg)
      continue
    }

    const [name = "", inline] = arg.slice(2).split(/=(.*)/s, 2)

    if (inline !== undefined) {
      flags[name] = inline
    } else if (valueFlags.includes(name)) {
      const value = argv[index + 1]

      if (value === undefined || value.startsWith("--")) {
        throw new Error(`--${name} attend une valeur.`)
      }

      flags[name] = value
      index += 1
    } else {
      flags[name] = true
    }
  }

  return { positionals, flags }
}

export function stringFlag(args: ParsedArgs, name: string): string | undefined {
  const value = args.flags[name]

  return typeof value === "string" ? value : undefined
}

export function booleanFlag(args: ParsedArgs, name: string): boolean {
  return args.flags[name] === true || args.flags[name] === "true"
}
