import type { APIRoute } from "astro"
import { PROJECT_TITLE } from "@tpl/shared/project"

import { PAGE_IDS } from "@/lib/i18n"
import { alternateUrls } from "@/lib/seo"

export const prerender = true

export const GET: APIRoute = () => {
  const pages = PAGE_IDS.flatMap((page) =>
    alternateUrls(page).map(
      (alternate) => `- [${page} (${alternate.locale})](${alternate.href})`
    )
  )

  return new Response(
    `# ${PROJECT_TITLE}

> ${PROJECT_TITLE} : site public.

## Pages

${pages.join("\n")}
`,
    { headers: { "content-type": "text/plain; charset=utf-8" } }
  )
}
