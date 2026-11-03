import { publicOrigins } from "@tpl/shared/edge/origins"

const { site } = publicOrigins(import.meta.env.DEV)

export function siteUrl(path = "/"): string {
  return `${site}${path}`
}
