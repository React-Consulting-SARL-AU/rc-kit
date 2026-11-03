import type { DevInboxStore } from "./store"
import type { OutgoingEmail } from "../dev-tools-contract"

export type SendEmail = (email: OutgoingEmail) => Promise<void>

/** The slice of the Cloudflare Email Service binding (`send_email`) a sender needs. */
export interface EmailBinding {
  send(message: {
    from: { email: string; name: string }
    html?: string
    subject: string
    text: string
    to: string
  }): Promise<unknown>
}

export interface DevAwareSenderOptions {
  /** Sends for real: usually `bindingDeliver(env.EMAIL, { email, name })`. */
  deliver: SendEmail
  inbox: () => DevInboxStore | Promise<DevInboxStore>
  isLocal: () => boolean
  log?: (line: string) => void
}

/** Locally nothing leaves the machine: each e-mail lands in the dev inbox (R2 `dev-inbox/`) and the log. */
export function createDevAwareSender({
  deliver,
  inbox,
  isLocal,
  log = console.info,
}: DevAwareSenderOptions): SendEmail {
  return async (email) => {
    if (isLocal()) {
      await (await inbox()).record(email)
      log(`[email] to=${email.to} subject="${email.subject}" → dev inbox`)

      return
    }

    await deliver(email)
  }
}

export function bindingDeliver(
  binding: EmailBinding,
  from: { email: string; name: string }
): SendEmail {
  return async (email) => {
    await binding.send({
      from,
      html: email.html,
      subject: email.subject,
      text: email.text,
      to: email.to,
    })
  }
}
