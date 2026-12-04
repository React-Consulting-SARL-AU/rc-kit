import { PUBLIC_SENTRY_DSN } from "astro:env/client"
import { initErrorReporting } from "@tpl/shared/observability/error-reporting"

initErrorReporting({ dsn: PUBLIC_SENTRY_DSN, front: "web" })
