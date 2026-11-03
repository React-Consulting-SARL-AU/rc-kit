import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"
import { AppShell } from "@/components/app-shell"
import { getSessionUser } from "@/lib/session"

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const user = await getSessionUser()

    if (!user) {
      throw redirect({ to: "/login" })
    }

    return { user }
  },
  component: AppLayout,
})

function AppLayout() {
  const { user } = Route.useRouteContext()

  return (
    <AppShell user={user}>
      <Outlet />
    </AppShell>
  )
}
