import { type Ref, useEffect, useImperativeHandle, useRef } from "react"
import { loadTurnstile, turnstileSiteKey } from "@/lib/turnstile"

const TOKEN_TIMEOUT_MS = 20_000

export interface TTurnstileHandle {
  /** Resolves `null` when no site key is configured: the API then decides whether a captcha is required. */
  getToken: () => Promise<string | null>
  reset: () => void
}

interface TWaiter {
  resolve: (token: string) => void
  reject: (error: Error) => void
}

export interface TTurnstileChallengeProps {
  ref: Ref<TTurnstileHandle>
  action?: string
}

/** Invisible widget: it solves in the background as soon as the page loads, and only shows up if Cloudflare asks for an interaction. */
export function TurnstileChallenge({ ref, action }: TTurnstileChallengeProps) {
  const container = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const token = useRef<string | null>(null)
  const failure = useRef<Error | null>(null)
  const waiters = useRef<TWaiter[]>([])
  const siteKey = turnstileSiteKey()

  function settle(result: { token: string } | { error: Error }) {
    const pending = waiters.current
    waiters.current = []

    for (const waiter of pending) {
      if ("token" in result) {
        waiter.resolve(result.token)
      } else {
        waiter.reject(result.error)
      }
    }
  }

  useEffect(() => {
    if (!siteKey) {
      return
    }

    let cancelled = false

    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !container.current) {
          return
        }

        widgetId.current = turnstile.render(container.current, {
          sitekey: siteKey,
          action,
          appearance: "interaction-only",
          language: "fr",
          "refresh-expired": "auto",
          callback: (value) => {
            token.current = value
            failure.current = null
            settle({ token: value })
          },
          "error-callback": (code) => {
            token.current = null
            failure.current = new Error(`turnstile-${code}`)
            settle({ error: failure.current })
          },
          "expired-callback": () => {
            token.current = null
          },
        })
      })
      .catch((error: Error) => {
        failure.current = error
        settle({ error })
      })

    return () => {
      cancelled = true
      if (widgetId.current) {
        window.turnstile?.remove(widgetId.current)
        widgetId.current = null
      }
    }
  }, [siteKey, action])

  useImperativeHandle(ref, () => ({
    getToken() {
      if (!siteKey) {
        return Promise.resolve(null)
      }
      if (token.current) {
        return Promise.resolve(token.current)
      }
      if (failure.current) {
        return Promise.reject(failure.current)
      }

      return new Promise<string>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          waiters.current = waiters.current.filter(
            (waiter) => waiter.resolve !== onToken
          )
          reject(new Error("turnstile-timeout"))
        }, TOKEN_TIMEOUT_MS)

        function onToken(value: string) {
          window.clearTimeout(timer)
          resolve(value)
        }

        waiters.current.push({
          resolve: onToken,
          reject: (error) => {
            window.clearTimeout(timer)
            reject(error)
          },
        })
      })
    },
    reset() {
      token.current = null
      failure.current = null
      if (widgetId.current) {
        window.turnstile?.reset(widgetId.current)
      }
    },
  }))

  if (!siteKey) {
    return null
  }

  return <div ref={container} className="flex justify-center empty:hidden" />
}
