export type EnvAliases = Record<string, string>

export function withEnvAliases(
  values: Record<string, string>,
  aliases: EnvAliases | undefined
): Record<string, string> {
  const derived = Object.entries(aliases ?? {}).flatMap(([alias, source]) => {
    const value = values[source]

    return value === undefined ? [] : [[alias, value] as const]
  })

  return { ...values, ...Object.fromEntries(derived) }
}

export function aliasedKeys(aliases: EnvAliases | undefined): string[] {
  return Object.entries(aliases ?? {}).flat()
}
