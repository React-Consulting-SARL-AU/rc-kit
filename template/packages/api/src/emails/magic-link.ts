import { PROJECT_TITLE } from "@tpl/shared/project"
import { escapeHtml } from "./escape-html"
import { emailLayout } from "./layout"
import type { OutgoingEmail } from "../lib/dev-tools-contract"

export function renderMagicLinkEmail({
  to,
  url,
  expiresInMinutes,
}: {
  to: string
  url: string
  expiresInMinutes: number
}): OutgoingEmail {
  const subject = `Votre lien de connexion · ${PROJECT_TITLE}`

  const html = emailLayout(
    "Connexion au back office",
    `<p style="margin:0 0 24px;color:#52525b;font-size:15px;line-height:1.6">Ce lien est valable ${expiresInMinutes} minutes et ne sert qu'une fois.</p>
                <a href="${escapeHtml(url)}" style="display:inline-block;background:#18181b;color:#fafafa;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 28px;border-radius:8px">Me connecter</a>
                <p style="margin:24px 0 0;color:#71717a;font-size:12px;line-height:1.6">Vous n'avez rien demandé ? Ignorez ce message.</p>`
  )

  const text = `Connexion au back office ${PROJECT_TITLE}

Ouvrez ce lien (valable ${expiresInMinutes} minutes, une seule fois) :
${url}

Vous n'avez rien demandé ? Ignorez ce message.`

  return { to, subject, html, text }
}
