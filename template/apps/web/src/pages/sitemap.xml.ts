import type { APIRoute } from "astro"

import { PAGE_IDS } from "@/lib/i18n"
import { alternateUrls, xDefaultUrl } from "@/lib/seo"

export const prerender = true

export const GET: APIRoute = () => {
  const urls = PAGE_IDS.flatMap((page) => {
    const alternates = alternateUrls(page)
    const links = [
      ...alternates.map(
        (alternate) =>
          `<xhtml:link rel="alternate" hreflang="${alternate.locale}" href="${alternate.href}"/>`
      ),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${xDefaultUrl(page)}"/>`,
    ].join("")

    return alternates.map(
      (alternate) => `<url><loc>${alternate.href}</loc>${links}</url>`
    )
  })

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`,
    { headers: { "content-type": "application/xml; charset=utf-8" } }
  )
}
