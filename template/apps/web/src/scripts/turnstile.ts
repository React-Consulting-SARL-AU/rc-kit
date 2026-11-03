const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"

interface TTurnstileOptions {
  sitekey: string
  action?: string
  execution?: "render" | "execute"
  appearance?: "always" | "execute" | "interaction-only"
  "response-field"?: boolean
  "refresh-expired"?: "auto" | "manual" | "never"
  callback?: (token: string) => void
  "error-callback"?: (code: string) => boolean
  "expired-callback"?: () => void
  "timeout-callback"?: () => void
}

interface TTurnstileApi {
  render: (
    container: HTMLElement,
    options: TTurnstileOptions
  ) => string | undefined
  execute: (widgetId: string) => void
  reset: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TTurnstileApi
  }
}

interface TPendingToken {
  resolve: (token: string) => void
  reject: (error: Error) => void
}

interface TWidget {
  id: string
  pending?: TPendingToken
}

export class TurnstileUnavailableError extends Error {}

export class TurnstileChallengeError extends Error {}

const widgets = new WeakMap<HTMLFormElement, Promise<TWidget>>()

let scriptPromise: Promise<TTurnstileApi> | undefined

function loadTurnstile(): Promise<TTurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile)
  }

  scriptPromise ??= new Promise<TTurnstileApi>((resolve, reject) => {
    const script = document.createElement("script")

    script.src = TURNSTILE_SCRIPT_URL
    script.async = true
    script.addEventListener("load", () => {
      if (window.turnstile) {
        resolve(window.turnstile)
      } else {
        reject(new TurnstileUnavailableError("turnstile missing"))
      }
    })
    script.addEventListener("error", () => {
      scriptPromise = undefined
      script.remove()
      reject(new TurnstileUnavailableError("turnstile blocked"))
    })
    document.head.appendChild(script)
  })

  return scriptPromise
}

function settle(
  widget: TWidget,
  outcome: { token: string } | { error: Error }
): void {
  const pending = widget.pending

  widget.pending = undefined

  if (!pending) {
    return
  }

  if ("token" in outcome) {
    pending.resolve(outcome.token)
  } else {
    pending.reject(outcome.error)
  }
}

async function renderWidget(form: HTMLFormElement): Promise<TWidget> {
  const api = await loadTurnstile()
  const slot = form.querySelector<HTMLElement>("[data-turnstile-slot]")
  const sitekey = form.dataset.turnstileSiteKey

  if (!slot || !sitekey) {
    throw new TurnstileUnavailableError("turnstile not configured")
  }

  const widget: TWidget = { id: "" }
  const id = api.render(slot, {
    sitekey,
    action: "contact",
    execution: "execute",
    appearance: "interaction-only",
    "response-field": false,
    "refresh-expired": "manual",
    callback: (token) => settle(widget, { token }),
    "error-callback": (code) => {
      settle(widget, { error: new TurnstileChallengeError(code) })
      return true
    },
    "expired-callback": () =>
      settle(widget, { error: new TurnstileChallengeError("expired") }),
    "timeout-callback": () =>
      settle(widget, { error: new TurnstileChallengeError("timeout") }),
  })

  if (!id) {
    throw new TurnstileUnavailableError("turnstile render failed")
  }

  widget.id = id

  return widget
}

function ensureWidget(form: HTMLFormElement): Promise<TWidget> {
  const existing = widgets.get(form)

  if (existing) {
    return existing
  }

  const widget = renderWidget(form)

  widgets.set(form, widget)
  widget.catch(() => widgets.delete(form))

  return widget
}

/** Invisible: the challenge runs on submit and only shows up if Cloudflare asks for an interaction. */
export async function getTurnstileToken(
  form: HTMLFormElement
): Promise<string> {
  const widget = await ensureWidget(form)
  const api = await loadTurnstile()

  settle(widget, { error: new TurnstileChallengeError("superseded") })

  return new Promise<string>((resolve, reject) => {
    widget.pending = { resolve, reject }
    api.execute(widget.id)
  })
}

export function resetTurnstile(form: HTMLFormElement): void {
  void widgets
    .get(form)
    ?.then((widget) => window.turnstile?.reset(widget.id))
    .catch(() => undefined)
}

export function prepareTurnstile(form: HTMLFormElement): void {
  form.addEventListener(
    "focusin",
    () => void ensureWidget(form).catch(() => undefined),
    { once: true }
  )
}
