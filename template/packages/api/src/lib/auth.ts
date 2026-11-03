import { PROJECT_TITLE } from "@tpl/shared/project"
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { APIError } from "better-auth/api"
import { captcha } from "better-auth/plugins/captcha"
import { magicLink } from "better-auth/plugins/magic-link"
import { renderMagicLinkEmail } from "../emails/magic-link"
import { sendEmail } from "../emails/send"
import { env, prisma } from "./context"
import { isAdminEmail } from "./environment"

export const AUTH_BASE_PATH = "/api/auth"

const MAGIC_LINK_EXPIRES_IN_SECONDS = 15 * 60
const SESSION_EXPIRES_IN_SECONDS = 30 * 24 * 60 * 60

/** D1 has no interactive transactions; hiding `$transaction` makes the adapter run its steps sequentially. */
function withoutInteractiveTransactions<T extends object>(client: T): T {
  return new Proxy(client, {
    get: (target, key) =>
      key === "$transaction" ? undefined : Reflect.get(target, key),
  })
}

function signInCaptcha() {
  if (!env.TURNSTILE_SECRET_KEY) {
    return []
  }

  return [
    captcha({
      provider: "cloudflare-turnstile",
      secretKey: env.TURNSTILE_SECRET_KEY,
      endpoints: ["/sign-in/magic-link"],
    }),
  ]
}

function createAuth() {
  return betterAuth({
    appName: PROJECT_TITLE,
    baseURL: env.ADMIN_URL,
    basePath: AUTH_BASE_PATH,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.ADMIN_URL],
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    database: prismaAdapter(withoutInteractiveTransactions(prisma), {
      provider: "sqlite",
    }),
    plugins: [
      ...signInCaptcha(),
      magicLink({
        expiresIn: MAGIC_LINK_EXPIRES_IN_SECONDS,
        storeToken: "hashed",
        // The answer is the same for every address, so the form never reveals who is an admin.
        async sendMagicLink({ email, url }) {
          if (!isAdminEmail(email)) {
            return
          }

          await sendEmail(
            renderMagicLinkEmail({
              to: email,
              url,
              expiresInMinutes: MAGIC_LINK_EXPIRES_IN_SECONDS / 60,
            })
          )
        },
      }),
    ],
    session: {
      expiresIn: SESSION_EXPIRES_IN_SECONDS,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    rateLimit: {
      enabled: true,
      customRules: {
        "/get-session": false,
        "/sign-in/magic-link": { window: 60, max: 3 },
      },
    },
    databaseHooks: {
      user: {
        create: {
          async before(user) {
            if (!isAdminEmail(user.email)) {
              throw new APIError("FORBIDDEN", {
                message: "Cette adresse n'a pas accès au back office.",
              })
            }

            return {
              data: { ...user, name: user.name || user.email.split("@")[0] },
            }
          },
        },
      },
    },
  })
}

let instance: ReturnType<typeof createAuth> | undefined

export function auth() {
  instance ??= createAuth()

  return instance
}
