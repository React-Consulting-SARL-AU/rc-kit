import {
  CAPTCHA_HEADER,
  TURNSTILE_DUMMY_TOKEN,
} from "@tpl/shared/edge/turnstile"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Send } from "lucide-react"
import { toast } from "sonner"
import { useDevToolsClient } from "@/components/dev-toolbar/dev-toolbar-context"
import { DEV_ACTION_CLASS_NAME } from "@/components/dev-toolbar/dev-toolbar-environment-panel"
import { api, unwrap } from "@/lib/api"
import { authClient } from "@/lib/auth-client"

const ACCOUNTS_QUERY_KEY = ["dev-tools", "accounts"] as const

export function DevSignInLinks() {
  const client = useDevToolsClient()
  const queryClient = useQueryClient()

  const accounts = useQuery({
    queryKey: ACCOUNTS_QUERY_KEY,
    queryFn: () => unwrap(api.dev.accounts.get()),
    throwOnError: false,
  })

  async function sendSignInLink(email: string) {
    const { error } = await authClient.signIn.magicLink({
      email,
      callbackURL: "/",
      errorCallbackURL: "/login",
      fetchOptions: { headers: { [CAPTCHA_HEADER]: TURNSTILE_DUMMY_TOKEN } },
    })

    if (error) {
      toast.error(error.message ?? "Envoi impossible.")
      return
    }

    toast.success(`Lien envoyé à ${email} : ouvrez la boîte mail.`)
    await queryClient.invalidateQueries({ queryKey: client.queryKeys.inbox })
  }

  return (
    <>
      {accounts.data?.adminEmails.map((email) => (
        <button
          key={email}
          type="button"
          onClick={() => void sendSignInLink(email)}
          className={DEV_ACTION_CLASS_NAME}
        >
          <Send aria-hidden="true" className="size-4" />
          Lien de connexion · {email}
        </button>
      ))}
    </>
  )
}
