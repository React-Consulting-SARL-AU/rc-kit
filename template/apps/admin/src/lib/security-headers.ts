const HEADERS: Record<string, string> = {
  "referrer-policy": "same-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
}

export function withSecurityHeaders(response: Response): Response {
  const secured = new Response(response.body, response)

  for (const [name, value] of Object.entries(HEADERS)) {
    if (!secured.headers.has(name)) {
      secured.headers.set(name, value)
    }
  }

  return secured
}
