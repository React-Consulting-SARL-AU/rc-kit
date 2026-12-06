import { browserErrorOptions } from "@react-consulting/rc-kit/observability/browser"
import { buildRelease } from "./build-release"

export type TErrorReportingFront = "admin" | "web"

export interface TErrorReportingOptions {
  dsn: string | undefined
  front: TErrorReportingFront
}

let loading: Promise<void> | null = null

// The SDK stays out of the entry bundle, and only `init` is imported so the chunk keeps to what it uses.
export function initErrorReporting({
  dsn,
  front,
}: TErrorReportingOptions): void {
  if (loading || typeof window === "undefined" || !import.meta.env.PROD) {
    return
  }

  if (!dsn) {
    return
  }

  loading = import("./sentry-browser")
    .then(({ init }) => {
      init(browserErrorOptions({ dsn, front, release: buildRelease() }))
    })
    .catch(() => undefined)
}
