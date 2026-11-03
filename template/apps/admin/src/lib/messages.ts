import { api, unwrap } from "@/lib/api"

export function fetchMessages() {
  return unwrap(api.admin.messages.get())
}
