export type DevEnv = Readonly<Record<string, string | undefined>>

export interface DevPortRoute {
  label: string
  whenMissing?: "next" | "main"
}

export interface DevPortLayout<TServer extends string> {
  servers: readonly TServer[]
  routes?: Readonly<Partial<Record<TServer, string | DevPortRoute>>>
  defaults: number | Readonly<Record<TServer, number>>
}

export declare function portOf(value: string | undefined): number | undefined

export declare function originOf(value: string | undefined): string | undefined

export declare function pupitreRoutePort(
  env: DevEnv,
  label: string
): number | undefined

export declare function pupitreRouteOrigin(
  env: DevEnv,
  label: string
): string | undefined

export declare function portRangeOf(
  value: string | undefined
): number[] | undefined

export declare function devPortsOf<TServer extends string>(
  layout: DevPortLayout<TServer>,
  env: DevEnv
): Readonly<Record<TServer, number>>

export declare function pupitreEnvOf(env: DevEnv): Record<string, string>

export declare function pupitrePublicHosts(env: DevEnv): string[]

export declare function processDevEnv(injected?: DevEnv): DevEnv
