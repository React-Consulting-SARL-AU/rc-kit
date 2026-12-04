declare namespace Cloudflare {
  interface Env {
    /** The admin Worker (`tpl-admin-*`): it alone reads D1 and R2 and serves the API. */
    API: Fetcher
    ENVIRONMENT: string
    /** Empty outside production: server errors stay local. */
    SENTRY_DSN?: string
    /** Comma-separated DSNs the browser error tunnel may relay to. */
    SENTRY_TUNNEL_DSNS?: string
  }
}
