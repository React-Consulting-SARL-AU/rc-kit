import { createContext, type ReactNode, useContext } from "react"
import { createPortal } from "react-dom"

const PageActionsTarget = createContext<HTMLElement | null>(null)

/** Lets the child routes of a section fill the header their layout keeps mounted. */
export function PageActionsProvider({
  target,
  children,
}: {
  children: ReactNode
  target: HTMLElement | null
}) {
  return (
    <PageActionsTarget.Provider value={target}>
      {children}
    </PageActionsTarget.Provider>
  )
}

export function PageActions({ children }: { children: ReactNode }) {
  const target = useContext(PageActionsTarget)

  return target ? createPortal(children, target) : null
}
