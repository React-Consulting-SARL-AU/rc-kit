import { Elysia } from "elysia"
import { env } from "../lib/context"
import { devInbox } from "../lib/dev-inbox"
import { devRoutes } from "../lib/dev-inbox/routes"
import { adminEmails, isLocalEnvironment } from "../lib/environment"

const registryDevRoutes = devRoutes({
  isLocal: isLocalEnvironment,
  inbox: devInbox,
  environment: () => ({
    environment: env.ENVIRONMENT,
    entries: [
      { label: "Admin", value: env.ADMIN_URL },
      { label: "Expéditeur", value: env.EMAIL_FROM },
    ],
    links: [{ label: "Ouvrir le site", href: env.PUBLIC_SITE_URL }],
  }),
})

// The registry plugin's 404 guard is local to it, so the project route repeats it.
const accountRoutes = new Elysia({ prefix: "/dev" })
  .onBeforeHandle(({ status }) => {
    if (!isLocalEnvironment()) {
      return status(404, { message: "Not Found" })
    }
  })
  .get("/accounts", () => ({ adminEmails: adminEmails() }))

export const devRoutesWithAccounts = new Elysia()
  .use(registryDevRoutes)
  .use(accountRoutes)
