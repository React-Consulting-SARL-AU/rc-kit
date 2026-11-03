declare namespace Cloudflare {
  interface Env {
    /** The admin Worker (`tpl-admin-*`): it alone reads D1 and R2 and serves the API. */
    API: Fetcher
  }
}
