import { PROJECT_TITLE } from "@tpl/shared/project"
import { useNavigate } from "@tanstack/react-router"
import { LogOut } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"
import type { TSessionUser } from "@/lib/session"

export interface TAppShellProps {
  user: TSessionUser
  children: ReactNode
}

export function AppShell({ user, children }: TAppShellProps) {
  const navigate = useNavigate()

  async function signOut() {
    await authClient.signOut()
    await navigate({ to: "/login" })
  }

  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4">
          <p className="font-display text-sm font-semibold">{PROJECT_TITLE}</p>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-ink-3 sm:inline">
              {user.email}
            </span>
            <Button size="sm" variant="ghost" onClick={signOut}>
              <LogOut aria-hidden="true" className="size-4" />
              Déconnexion
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  )
}
