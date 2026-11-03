import { useSyncExternalStore } from "react"

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange)
  window.addEventListener("offline", onChange)

  return () => {
    window.removeEventListener("online", onChange)
    window.removeEventListener("offline", onChange)
  }
}

function readOnline(): boolean {
  return navigator.onLine
}

function readServerOnline(): boolean {
  return true
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, readOnline, readServerOnline)
}
