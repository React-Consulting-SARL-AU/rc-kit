import type { TMessageInput } from "@tpl/shared/messages"
import { PROJECT_TITLE } from "@tpl/shared/project"
import { escapeHtml } from "./escape-html"
import { emailLayout } from "./layout"
import type { OutgoingEmail } from "../lib/dev-tools-contract"

export function renderNewMessageEmail({
  to,
  message,
  adminUrl,
}: {
  to: string
  message: Pick<TMessageInput, "name" | "email" | "body">
  adminUrl: string
}): OutgoingEmail {
  const subject = `Nouveau message de ${message.name} · ${PROJECT_TITLE}`

  const html = emailLayout(
    "Nouveau message",
    `<p style="margin:0 0 8px;font-size:15px"><strong>${escapeHtml(message.name)}</strong> &lt;${escapeHtml(message.email)}&gt;</p>
                <p style="margin:0 0 24px;color:#52525b;font-size:15px;line-height:1.6;white-space:pre-line">${escapeHtml(message.body)}</p>
                <a href="${escapeHtml(adminUrl)}" style="color:#18181b;font-size:14px">Ouvrir le back office</a>`
  )

  const text = `Nouveau message de ${message.name} <${message.email}>

${message.body}

${adminUrl}`

  return { to, subject, html, text }
}
