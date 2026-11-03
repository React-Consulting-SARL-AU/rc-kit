import { env } from "./context"

export const LOCAL_ENVIRONMENT = "local"

export function isLocalEnvironment(): boolean {
  return env.ENVIRONMENT === LOCAL_ENVIRONMENT
}

export function adminEmails(): string[] {
  return env.ADMIN_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

export function isAdminEmail(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase())
}
