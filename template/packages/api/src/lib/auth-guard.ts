import { Elysia } from "elysia"
import { auth } from "./auth"

export const authGuard = new Elysia({ name: "auth-guard" }).macro({
  authenticated: {
    async resolve({ status, request }) {
      const session = await auth().api.getSession({ headers: request.headers })

      if (!session) {
        return status(401, { message: "Authentification requise." })
      }

      return { user: session.user }
    },
  },
})
