import {
  CircleAlert,
  type LucideIcon,
  SearchX,
  ShieldX,
  WifiOff,
} from "lucide-react"
import { createContext, type ReactNode, useContext, useMemo } from "react"
import { RetryButton } from "@/components/ui/retry-button"
import { useOnline } from "@/hooks/use-online"
import { type UiLabels, useUiLabels } from "@/lib/ui-labels"
import { cn } from "@/lib/utils"

export type ErrorStateSize = "section" | "page"

export type ErrorKind = "forbidden" | "notFound" | "error"

export type ErrorStateTone = "light" | "dark"

export interface ErrorStateProps {
  className?: string
  /** Shows the error's stack under the message; on by default in dev builds. */
  details?: boolean
  error: unknown
  /** Overrides the kind the `ErrorReaders` read from the error. */
  kind?: ErrorKind
  /** A message meant for people; defaults to what `ErrorReaders.messageOf` finds, never on a refusal. */
  message?: string
  /** Tells the offline story even when the browser still claims a connection. */
  offline?: boolean
  onRetry?: () => void
  retrying?: boolean
  /** `section` sits inside a card; `page` stands alone in its own frame. */
  size?: ErrorStateSize
  title?: string
  /** `dark` sits on the `night` surfaces, such as the dev toolbar. */
  tone?: ErrorStateTone
}

interface Explanation {
  body: string
  icon: LucideIcon
  retryable: boolean
  title: string
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined
  }

  const status = (error as { status?: unknown }).status

  if (typeof status === "number") {
    return status
  }

  return statusOf((error as { cause?: unknown }).cause)
}

/** Reads `status` on the error or its `cause`, as Eden, fetch wrappers and most HTTP clients set it. */
export function errorKindOf(error: unknown): ErrorKind {
  const status = statusOf(error)

  if (status === 401 || status === 403) {
    return "forbidden"
  }

  return status === 404 ? "notFound" : "error"
}

export interface ErrorReaders {
  kindOf: (error: unknown) => ErrorKind
  /** The API's own explanation, already in the user's language; `undefined` keeps the generic text. */
  messageOf: (error: unknown) => string | undefined
}

const DEFAULT_ERROR_READERS: ErrorReaders = {
  kindOf: errorKindOf,
  messageOf: () => undefined,
}

const ErrorReadersContext = createContext<ErrorReaders>(DEFAULT_ERROR_READERS)

/** Teaches every `ErrorState` and `QueryView` the project's own error classes; unset readers keep the defaults. */
export function ErrorReadersProvider({
  readers,
  children,
}: {
  children: ReactNode
  readers: Partial<ErrorReaders>
}) {
  const value = useMemo(
    () => ({ ...DEFAULT_ERROR_READERS, ...readers }),
    [readers]
  )

  return (
    <ErrorReadersContext.Provider value={value}>
      {children}
    </ErrorReadersContext.Provider>
  )
}

export function useErrorReaders(): ErrorReaders {
  return useContext(ErrorReadersContext)
}

function explain(
  kind: ErrorKind,
  online: boolean,
  labels: UiLabels,
  message: string | undefined
): Explanation {
  if (!online) {
    return {
      body: labels.offlineBody,
      icon: WifiOff,
      retryable: true,
      title: labels.offlineTitle,
    }
  }

  if (kind === "forbidden") {
    return {
      body: message ?? labels.forbiddenBody,
      icon: ShieldX,
      retryable: false,
      title: labels.forbiddenTitle,
    }
  }

  if (kind === "notFound") {
    return {
      body: message ?? labels.notFoundBody,
      icon: SearchX,
      retryable: false,
      title: labels.notFoundTitle,
    }
  }

  return {
    body: message ?? labels.errorBody,
    icon: CircleAlert,
    retryable: true,
    title: labels.errorTitle,
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? (error.stack ?? error.message) : String(error)
}

/** A read that failed: says why in plain words and offers to try again when it can help. */
export function ErrorState({
  error,
  kind,
  message,
  details = import.meta.env.DEV,
  offline = false,
  onRetry,
  retrying = false,
  size = "section",
  title,
  tone = "light",
  className,
}: ErrorStateProps) {
  const labels = useUiLabels()
  const readers = useErrorReaders()
  const online = useOnline() && !offline
  const resolvedKind = kind ?? readers.kindOf(error)
  const explanation = explain(
    resolvedKind,
    online,
    labels,
    message ??
      (resolvedKind === "forbidden" ? undefined : readers.messageOf(error))
  )
  const Icon = explanation.icon
  const page = size === "page"
  const dark = tone === "dark"

  return (
    <div
      className={cn(
        "reveal flex flex-col items-center gap-3 px-6 text-center",
        page && "rounded-lg border py-14 sm:py-20",
        page &&
          (dark ? "border-night-line bg-night-2" : "border-line bg-surface"),
        !page && "py-10",
        className
      )}
      role="alert"
    >
      <span
        className={cn(
          "grid place-items-center rounded-md bg-danger-soft text-danger",
          page ? "size-14" : "size-12"
        )}
      >
        <Icon aria-hidden="true" className={page ? "size-6" : "size-5"} />
      </span>
      <p
        className={cn(
          "font-display font-semibold",
          dark ? "text-chalk" : "text-ink",
          page ? "text-2xl" : "text-base"
        )}
      >
        {title ?? explanation.title}
      </p>
      <p
        className={cn(
          "max-w-sm text-sm leading-snug",
          dark ? "text-chalk-2" : "text-ink-3"
        )}
      >
        {explanation.body}
      </p>
      {onRetry && explanation.retryable ? (
        <RetryButton
          className="mt-1"
          onRetry={onRetry}
          retrying={retrying}
          size={page ? "md" : "sm"}
        />
      ) : null}
      {details && explanation.retryable && online && error ? (
        <details
          className={cn(
            "mt-2 w-full max-w-xl rounded-md border text-left text-sm",
            dark ? "border-night-line text-chalk-2" : "border-line text-ink-2"
          )}
        >
          <summary className="cursor-pointer px-4 py-2.5 text-xs font-semibold uppercase tracking-wider">
            {labels.details}
          </summary>
          <pre className="overflow-x-auto px-4 pb-4 font-mono text-xs leading-relaxed">
            {describe(error)}
          </pre>
        </details>
      ) : null}
    </div>
  )
}
