const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

const HTML_SPECIAL_RE = /[&<>"']/g

export function escapeHtml(value: string): string {
  return value.replace(HTML_SPECIAL_RE, (char) => HTML_ESCAPES[char] ?? char)
}
