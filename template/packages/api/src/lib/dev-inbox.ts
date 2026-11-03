import { env } from "./context"
import { createR2DevInbox } from "./dev-inbox/store"

export function devInbox() {
  return createR2DevInbox(env.MEDIA)
}
