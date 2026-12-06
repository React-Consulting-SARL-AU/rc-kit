import {
  serverErrorOptions,
  reportableContext,
} from "@react-consulting/rc-kit/observability/server"
import {
  type CloudflareOptions,
  captureException,
  type getClient,
  withScope,
  withSentry,
} from "@sentry/cloudflare"
import { buildRelease } from "./build-release"

export type TServerService = "tpl-admin" | "tpl-web"

type TExportedHandler = Parameters<typeof withSentry>[1]
type TSentryClient = ReturnType<typeof getClient>

let isolateClient: TSentryClient

// A callback the runtime schedules outside the invocation's scope still reports through the isolate's client.
const isolateClientIntegration = {
  name: "IsolateClient",
  setup(client: NonNullable<TSentryClient>) {
    isolateClient = client
  },
}

function errorTrackingOptions(
  service: TServerService,
  env: unknown
): CloudflareOptions {
  const options = serverErrorOptions({
    env,
    release: buildRelease(),
    service,
  })

  return {
    ...options,
    integrations: <TItem extends { name: string }>(defaults: TItem[]) => [
      ...options.integrations(defaults),
      isolateClientIntegration,
    ],
  }
}

export function withErrorTracking<THandler extends TExportedHandler>(
  service: TServerService,
  handler: THandler
): THandler {
  return withSentry(
    (env: unknown) => errorTrackingOptions(service, env),
    handler
  )
}

// A no-op unless the SDK is enabled: production, with a DSN.
export function reportServerError(
  error: unknown,
  context: Record<string, unknown> = {}
): void {
  const { extra, tags } = reportableContext(context)

  withScope((scope) => {
    if (!scope.getClient() && isolateClient) {
      scope.setClient(isolateClient)
    }

    scope.setTags(tags)
    scope.setExtras(extra)
    captureException(error)
  })
}
