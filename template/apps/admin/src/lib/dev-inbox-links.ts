const ANCHOR_RE = /<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi
const TAG_RE = /<[^>]+>/g
const WHITESPACE_RE = /\s+/g
const BARE_URL_RE = /https?:\/\/[^\s"'<>]+/g
const ACTION_PATH_RE =
  /\/(auth|invitation|magic-link|verify|reset)\b|[?&](token|code)=/i
const NUMERIC_ENTITY_RE = /&#(x[0-9a-f]+|\d+);/gi
const MAX_ACTION_LINKS = 3

export interface DevInboxActionLink {
  href: string
  label: string
}

function decodeEntities(value: string): string {
  return value
    .replace(NUMERIC_ENTITY_RE, (_match, code: string) =>
      String.fromCodePoint(
        code.startsWith("x") ? Number.parseInt(code.slice(1), 16) : Number(code)
      )
    )
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&nbsp;", " ")
}

function toPlainText(html: string): string {
  return decodeEntities(html.replace(TAG_RE, " "))
    .replace(WHITESPACE_RE, " ")
    .trim()
}

/** The buttons a mail asks its reader to press (sign-in, invitation, reset), so the toolbar opens them in one click. */
export function extractActionLinks(
  html: string | null,
  text: string
): DevInboxActionLink[] {
  const links: DevInboxActionLink[] = []
  const seen = new Set<string>()

  const add = (href: string, label: string) => {
    if (
      !href.startsWith("http") ||
      seen.has(href) ||
      !ACTION_PATH_RE.test(href)
    ) {
      return
    }

    seen.add(href)
    links.push({ href, label: label || href })
  }

  for (const match of (html ?? "").matchAll(ANCHOR_RE)) {
    add(decodeEntities(match[2] ?? "").trim(), toPlainText(match[3] ?? ""))
  }

  for (const match of text.matchAll(BARE_URL_RE)) {
    add(match[0], "")
  }

  return links.slice(0, MAX_ACTION_LINKS)
}
