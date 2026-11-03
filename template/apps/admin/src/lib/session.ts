import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"

export interface TSessionUser {
  id: string
  name: string
  email: string
}

export const getSessionUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<TSessionUser | null> => {
    const headers = getRequestHeaders()
    if (!headers.get("cookie")) {
      return null
    }

    const { auth } = await import("@tpl/api/server")
    const session = await auth().api.getSession({ headers })
    if (!session?.user) {
      return null
    }

    const { id, name, email } = session.user

    return { id, name, email }
  }
)
