import type { APIRoute } from "astro"
import { env } from "cloudflare:workers"

export const GET: APIRoute = ({ request }) => env.API.fetch(request)
