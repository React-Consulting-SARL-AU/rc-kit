import { PROJECT_TITLE } from "@tpl/shared/project"
import { type QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router"
import { DevSignInLinks } from "@/components/dev-sign-in-links"
import { DevelopmentDevtools } from "@/components/dev-toolbar/development-devtools"
import { Toaster } from "@/components/ui/toaster"
import { TooltipProvider } from "@/components/ui/tooltip"
import appCss from "@/styles/app.css?url"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
        { name: "robots", content: "noindex, nofollow" },
        { title: `Back office · ${PROJECT_TITLE}` },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      ],
    }),
    component: RootComponent,
  }
)

function RootComponent() {
  const { queryClient } = Route.useRouteContext()

  return (
    <html lang="fr">
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <Outlet />
            <Toaster />
            <DevelopmentDevtools environmentActions={<DevSignInLinks />} />
          </TooltipProvider>
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}
