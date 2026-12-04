declare namespace Cloudflare {
  interface Env {
    DB: D1Database
    MEDIA: R2Bucket
    /** Cloudflare Email Service; never called while `ENVIRONMENT` is `local`. */
    EMAIL: SendEmail
    MESSAGES_RATE_LIMITER: RateLimit
    /** Absent: the contact form and the sign-in skip the Turnstile check. */
    TURNSTILE_SECRET_KEY?: string
    BETTER_AUTH_SECRET: string
    PUBLIC_SITE_URL: string
    /** Better Auth's base URL, so its cookies and magic links live on the admin's origin. */
    ADMIN_URL: string
    /** `local` on a dev machine: mails go to the dev inbox and the dev routes exist. */
    ENVIRONMENT: string
    EMAIL_FROM: string
    /** Comma-separated: the only addresses that receive a sign-in link. */
    ADMIN_EMAILS: string
    /** Empty outside production: server errors stay local. */
    SENTRY_DSN?: string
    /** Comma-separated DSNs the browser error tunnel may relay to. */
    SENTRY_TUNNEL_DSNS?: string
  }
}

interface CloudflareEnv extends Cloudflare.Env {}
