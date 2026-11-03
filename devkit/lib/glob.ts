const SPECIAL_RE = /[.+^${}()|[\]\\]/g

export function globToRegExp(pattern: string): RegExp {
  const source = pattern
    .replace(SPECIAL_RE, "\\$&")
    .replaceAll("*", ".*")
    .replaceAll("?", ".")

  return new RegExp(`^${source}$`)
}

export function matchesAny(
  value: string,
  patterns: readonly string[]
): boolean {
  return patterns.some((pattern) => globToRegExp(pattern).test(value))
}

export function filterKeys(
  values: Record<string, string>,
  include?: readonly string[],
  exclude?: readonly string[]
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([key]) =>
        (!include?.length || matchesAny(key, include)) &&
        !(exclude?.length && matchesAny(key, exclude))
    )
  )
}
