import { useCallback, useEffect, useState } from "react"

const STORAGE_KEY = "rc_dev_toolbar"

interface DevToolbarState {
  open: boolean
  tab: string
}

const DEFAULT_STATE: DevToolbarState = { open: false, tab: "inbox" }

function readState(): DevToolbarState {
  try {
    const stored = JSON.parse(
      window.sessionStorage.getItem(STORAGE_KEY) ?? "null"
    ) as Partial<DevToolbarState> | null

    return {
      open: stored?.open === true,
      tab: typeof stored?.tab === "string" ? stored.tab : DEFAULT_STATE.tab,
    }
  } catch {
    return DEFAULT_STATE
  }
}

/** Signing in again reloads the page; the tab's session brings the toolbar back where it was. */
export function useDevToolbarState() {
  const [state, setState] = useState(readState)

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Storage can be unavailable (private mode); the toolbar still works.
    }
  }, [state])

  const setOpen = useCallback((open: boolean) => {
    setState((current) => ({ ...current, open }))
  }, [])

  const setTab = useCallback((tab: string) => {
    setState((current) => ({ ...current, tab }))
  }, [])

  return { open: state.open, setOpen, setTab, tab: state.tab }
}
