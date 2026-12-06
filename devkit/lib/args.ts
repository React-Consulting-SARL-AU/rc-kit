export interface ParsedArgs {
  positionals: string[]
  flags: Record<string, string | true>
  repeated: Record<string, string[]>
}

export function parseArgs(
  argv: string[],
  valueFlags: readonly string[]
): ParsedArgs {
  const positionals: string[] = []
  const flags: Record<string, string | true> = {}
  const repeated: Record<string, string[]> = {}
  const setValue = (name: string, value: string) => {
    flags[name] = value
    repeated[name] = [...(repeated[name] ?? []), value]
  }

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
      setValue(name, inline)
    } else if (valueFlags.includes(name)) {
      const value = argv[index + 1]

      if (value === undefined || value.startsWith("--")) {
        throw new Error(`--${name} attend une valeur.`)
      }

      setValue(name, value)
      index += 1
    } else {
      flags[name] = true
    }
  }

  return { positionals, flags, repeated }
}

export function stringFlag(args: ParsedArgs, name: string): string | undefined {
  const value = args.flags[name]

  return typeof value === "string" ? value : undefined
}

export function booleanFlag(args: ParsedArgs, name: string): boolean {
  return args.flags[name] === true || args.flags[name] === "true"
}

export function listFlag(args: ParsedArgs, name: string): string[] {
  return args.repeated[name] ?? []
}
