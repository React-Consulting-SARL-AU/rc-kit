import { lazy, Suspense, useSyncExternalStore } from "react"
import type { DevToolbarProps } from "@/components/dev-toolbar/dev-toolbar"

// Folded to nothing in production builds, so the toolbar chunk (with the project's own panels) is never emitted.
const ProjectDevToolbar = import.meta.env.DEV
  ? lazy(() =>
      import("@/components/dev-toolbar/project-dev-toolbar").then((module) => ({
        default: module.ProjectDevToolbar,
      }))
    )
  : () => null

const noSubscription = () => () => undefined

/** Mount once in the root layout, inside the QueryClientProvider; renders nothing outside `vite dev`. */
export function DevelopmentDevtools(props: DevToolbarProps) {
  const mounted = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )

  if (!(import.meta.env.DEV && mounted)) {
    return null
  }

  return (
    <Suspense fallback={null}>
      <ProjectDevToolbar {...props} />
    </Suspense>
  )
}
