import { env } from "cloudflare:workers"

// Service-binding requests never leave Cloudflare: the host is only a placeholder.
const API_ORIGIN = "https://api.internal"

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return env.API.fetch(`${API_ORIGIN}${path}`, init)
}
