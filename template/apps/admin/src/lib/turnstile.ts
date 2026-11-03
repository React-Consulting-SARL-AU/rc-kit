import { TURNSTILE_TEST_SITE_KEY } from "@tpl/shared/edge/turnstile"

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"

export interface TTurnstileRenderOptions {
  sitekey: string
  action?: string
  appearance?: "always" | "execute" | "interaction-only"
  language?: string
  "refresh-expired"?: "auto" | "manual" | "never"
  callback?: (token: string) => void
  "error-callback"?: (code: string) => void
  "expired-callback"?: () => void
}

export interface TTurnstileApi {
  render: (container: HTMLElement, options: TTurnstileRenderOptions) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TTurnstileApi
  }
}

export function turnstileSiteKey(): string {
  const configured = import.meta.env.VITE_TURNSTILE_SITE_KEY as
    | string
    | undefined

  if (configured) {
    return configured
  }

  return import.meta.env.DEV ? TURNSTILE_TEST_SITE_KEY : ""
}

let loading: Promise<TTurnstileApi> | null = null

export function loadTurnstile(): Promise<TTurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile)
  }

  loading ??= new Promise<TTurnstileApi>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = SCRIPT_URL
    script.async = true

    script.addEventListener("load", () => {
      if (window.turnstile) {
        resolve(window.turnstile)
      } else {
        reject(new Error("turnstile-unavailable"))
      }
    })
    script.addEventListener("error", () => {
      loading = null
      script.remove()
      reject(new Error("turnstile-unavailable"))
    })

    document.head.appendChild(script)
  })

  return loading
}
