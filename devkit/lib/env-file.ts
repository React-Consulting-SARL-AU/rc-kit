const DOTENV_LINE_RE =
  /^\s*(?:export\s+)?([\w.-]+)(?:\s*=\s*?|:\s+?)(\s*'(?:\\'|[^'])*'|\s*"(?:\\"|[^"])*"|\s*`(?:\\`|[^`])*`|[^#\r\n]+)?\s*(?:#.*)?$/gm
const SURROUNDING_QUOTES_RE = /^(['"`])([\s\S]*)\1$/m
const CARRIAGE_RETURN_RE = /\r\n?/g
const ESCAPED_NEWLINE_RE = /\\n/g
const ESCAPED_RETURN_RE = /\\r/g
const ENV_ASSIGNMENT_RE = /^(?:export\s+)?([A-Za-z0-9_]+)=/
const LINE_BREAK_RE = /[\r\n]/

export function parseEnvFile(content: string): Map<string, string> {
  const env = new Map<string, string>()
  const source = content.replace(CARRIAGE_RETURN_RE, "\n")

  for (const [, key = "", raw = ""] of source.matchAll(DOTENV_LINE_RE)) {
    const trimmed = raw.trim()
    const unquoted = trimmed.replace(SURROUNDING_QUOTES_RE, "$2")

    env.set(
      key,
      trimmed.startsWith('"')
        ? unquoted
            .replace(ESCAPED_NEWLINE_RE, "\n")
            .replace(ESCAPED_RETURN_RE, "\r")
        : unquoted
    )
  }

  return env
}

// dotenv (Wrangler, Vite, Astro) never unescapes \" or \\, so the quote style is picked to need no escaping.
function formatEnvValue(key: string, value: string): string {
  if (!LINE_BREAK_RE.test(value)) {
    if (!(value.includes('"') || value.includes("\\"))) {
      return `"${value}"`
    }

    if (!value.includes("'")) {
      return `'${value}'`
    }

    if (!value.includes("`")) {
      return `\`${value}\``
    }
  }

  throw new Error(
    `${key} ne peut pas être écrite telle quelle dans un fichier env : elle tient sur plusieurs lignes ou mélange tous les guillemets.`
  )
}

export function isWritableEnvValue(value: string): boolean {
  if (LINE_BREAK_RE.test(value)) {
    return false
  }

  const needsEscaping = value.includes('"') || value.includes("\\")

  return !needsEscaping || !value.includes("'") || !value.includes("`")
}

export function applyEnvValues(
  content: string,
  values: Record<string, string>,
  onlyMissing = false
): string {
  const env = parseEnvFile(content)
  const seen = new Set<string>()
  const endsWithNewline = content === "" || content.endsWith("\n")
  const body = content.endsWith("\n") ? content.slice(0, -1) : content
  const lines = (body === "" ? [] : body.split("\n")).map((line) => {
    const key = line.match(ENV_ASSIGNMENT_RE)?.[1]

    if (!(key && Object.hasOwn(values, key))) {
      return line
    }

    seen.add(key)

    if (onlyMissing && env.get(key)) {
      return line
    }

    return `${key}=${formatEnvValue(key, values[key] ?? "")}`
  })

  for (const [key, value] of Object.entries(values)) {
    if (seen.has(key) || (onlyMissing && env.get(key))) {
      continue
    }

    lines.push(`${key}=${formatEnvValue(key, value)}`)
  }

  return lines.join("\n") + (endsWithNewline && lines.length > 0 ? "\n" : "")
}
