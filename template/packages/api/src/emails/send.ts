import { PROJECT_TITLE } from "@tpl/shared/project"
import { env } from "../lib/context"
import { devInbox } from "../lib/dev-inbox"
import { bindingDeliver, createDevAwareSender } from "../lib/dev-inbox/send"
import { isLocalEnvironment } from "../lib/environment"

export const sendEmail = createDevAwareSender({
  deliver: (email) =>
    bindingDeliver(env.EMAIL, { email: env.EMAIL_FROM, name: PROJECT_TITLE })(
      email
    ),
  inbox: devInbox,
  isLocal: isLocalEnvironment,
})
