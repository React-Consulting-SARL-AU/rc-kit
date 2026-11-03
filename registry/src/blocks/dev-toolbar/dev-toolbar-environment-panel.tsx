import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DatabaseZap, ExternalLink } from "lucide-react"
import type { ReactNode } from "react"
import { useDevToolsClient } from "@/components/dev-toolbar/dev-toolbar-context"
import { QueryView } from "@/components/ui/query-view"
import { Skeleton } from "@/components/ui/skeleton"
import type { DevEnvironmentEntry } from "@/lib/dev-tools-contract"
import { useUiLabels } from "@/lib/ui-labels"

export const DEV_ACTION_CLASS_NAME =
  "inline-flex min-h-10 items-center gap-2 rounded-md border border-night-line px-3 text-sm font-medium text-chalk transition-colors hover:bg-chalk hover:text-ink focus-visible:outline-2 focus-visible:outline-chalk disabled:opacity-50"

function Row({ label, children }: { children: ReactNode; label: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-night-line py-2.5 text-sm">
      <dt className="shrink-0 text-xs font-semibold uppercase tracking-wider text-chalk-2">
        {label}
      </dt>
      <dd className="min-w-0 truncate text-right font-mono text-xs">
        {children}
      </dd>
    </div>
  )
}

const ROW_PLACEHOLDERS = ["a", "b", "c", "d", "e"]

function EnvironmentPending() {
  return (
    <div className="flex flex-col p-4">
      {ROW_PLACEHOLDERS.map((key) => (
        <div
          className="flex items-center justify-between gap-4 border-b border-night-line py-3"
          key={key}
        >
          <Skeleton className="h-3 w-24" tone="dark" />
          <Skeleton className="h-3.5 w-40 max-w-[50%]" tone="dark" />
        </div>
      ))}
    </div>
  )
}

export function DevToolbarEnvironmentPanel({
  actions,
  entries = [],
}: {
  actions?: ReactNode
  /** Rows only the browser knows, such as the signed-in account; shown after the server's. */
  entries?: readonly DevEnvironmentEntry[]
}) {
  const labels = useUiLabels().devToolbar
  const client = useDevToolsClient()
  const queryClient = useQueryClient()
  const environment = useQuery({
    queryFn: client.environment,
    queryKey: client.queryKeys.environment,
    retry: false,
    throwOnError: false,
  })

  return (
    <QueryView
      errorProps={{ message: labels.unavailable(client.base), tone: "dark" }}
      pending={<EnvironmentPending />}
      query={environment}
    >
      {(env) => (
        <div className="flex h-full min-h-0 flex-col gap-6 overflow-y-auto p-4">
          <dl>
            <Row label={labels.environmentName}>
              <span className="rounded-sm bg-accent px-1.5 py-0.5 text-accent-ink">
                {env.environment}
              </span>
            </Row>
            {[...env.entries, ...entries].map((entry) => (
              <Row key={entry.label} label={entry.label}>
                {entry.value}
              </Row>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            {actions}
            <button
              className={DEV_ACTION_CLASS_NAME}
              onClick={() => queryClient.clear()}
              type="button"
            >
              <DatabaseZap aria-hidden="true" className="size-4" />
              {labels.clearCache}
            </button>
            {env.links.map((link) => (
              <a
                className={DEV_ACTION_CLASS_NAME}
                href={link.href}
                key={link.href}
                rel="noopener"
                target="_blank"
              >
                <ExternalLink aria-hidden="true" className="size-4" />
                {link.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </QueryView>
  )
}
