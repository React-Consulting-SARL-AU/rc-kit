// E-mail clients ignore stylesheets and CSS variables: inline neutral colours are the only option here.
export function emailLayout(title: string, content: string): string {
  return `<!doctype html>
<html lang="fr">
  <body style="margin:0;background:#f4f4f5;font-family:Helvetica,Arial,sans-serif;color:#18181b">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:32px">
            <tr>
              <td>
                <h1 style="margin:0 0 16px;font-size:22px">${title}</h1>
                ${content}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}
