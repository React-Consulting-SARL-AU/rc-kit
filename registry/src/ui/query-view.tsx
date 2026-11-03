import type { UseQueryResult } from "@tanstack/react-query"
import type { ReactNode } from "react"
import {
  ErrorState,
  type ErrorStateProps,
  type ErrorStateSize,
} from "@/components/ui/error-state"
import { Pending } from "@/components/ui/pending"
import { SkeletonRows } from "@/components/ui/skeleton"

export interface QueryViewProps<T> {
  children: (data: T) => ReactNode
  className?: string
  /** Shown instead of `children` when `isEmpty(data)`; without it, `children` gets the empty data. */
  empty?: ReactNode
  /** Extra props for the error, such as `details`, the API's `message` or a `dark` tone. */
  errorProps?: Pick<ErrorStateProps, "details" | "kind" | "message" | "tone">
  errorSize?: ErrorStateSize
  errorTitle?: string
  isEmpty?: (data: T) => boolean
  /** Defaults to `SkeletonRows`; `null` shows nothing while loading. */
  pending?: ReactNode
  pendingLabel?: string
  query: UseQueryResult<T>
}

function hasNoItems(data: unknown): boolean {
  return Array.isArray(data) && data.length === 0
}

/** One way to show a read everywhere: skeleton, error with retry, empty, then the data. */
export function QueryView<T>({
  query,
  pending,
  pendingLabel,
  empty,
  isEmpty = hasNoItems,
  errorProps,
  errorSize = "section",
  errorTitle,
  className,
  children,
}: QueryViewProps<T>) {
  const { data } = query

  const retry = () => {
    void query.refetch()
  }

  if (data === undefined) {
    if (query.isError) {
      return (
        <ErrorState
          className={className}
          error={query.error}
          onRetry={retry}
          retrying={query.isFetching}
          size={errorSize}
          title={errorTitle}
          {...errorProps}
        />
      )
    }

    // A disabled query waits for its input: there is nothing to load yet.
    if (query.fetchStatus === "idle" || pending === null) {
      return null
    }

    if (query.fetchStatus === "paused") {
      return (
        <ErrorState
          className={className}
          error={null}
          offline
          onRetry={retry}
          size={errorSize}
          tone={errorProps?.tone}
        />
      )
    }

    return (
      <Pending className={className} label={pendingLabel}>
        {pending ?? <SkeletonRows />}
      </Pending>
    )
  }

  return empty !== undefined && isEmpty(data) ? empty : children(data)
}
