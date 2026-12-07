const RE_VARIABLE = /\$\{([A-Z_][A-Z0-9_]*)(?::-([^}]*))?\}/g

/** `${NAME}` and `${NAME:-default}`, as in a shell: an empty value takes the default. */
export function expandEnvTemplate(
  text: string,
  env: Readonly<Record<string, string | undefined>> = process.env
): string {
  return text.replace(
    RE_VARIABLE,
    (_, name: string, fallback: string | undefined) =>
      env[name] || fallback || ""
  )
}
