import {
  type Query,
  useIsFetching,
  useQueryClient,
} from "@tanstack/react-query"
import { useCallback, useSyncExternalStore } from "react"

function isStale(query: Query): boolean {
  return query.state.status === "error" && query.state.data !== undefined
}

/** Reads on screen whose last refresh failed while their previous data is still shown. */
export function useStaleQueries() {
  const queryClient = useQueryClient()
  const cache = queryClient.getQueryCache()

  const subscribe = useCallback(
    (onChange: () => void) => cache.subscribe(onChange),
    [cache]
  )
  const stale = useSyncExternalStore(
    subscribe,
    () => cache.findAll({ predicate: isStale, type: "active" }).length > 0,
    () => false
  )
  const retrying = useIsFetching({ predicate: isStale, type: "active" }) > 0

  const retry = () => {
    void queryClient.refetchQueries({ predicate: isStale, type: "active" })
  }

  return { retry, retrying, stale }
}
