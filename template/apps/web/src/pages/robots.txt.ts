import type { APIRoute } from "astro"

import { absoluteUrl } from "@/lib/seo"

export const prerender = true

export const GET: APIRoute = () =>
  new Response(
    `User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Disallow: /api/

Sitemap: ${absoluteUrl("/sitemap.xml")}
`,
    { headers: { "content-type": "text/plain; charset=utf-8" } }
  )
