import type { BuildConfig, RcConfig } from "./config"
import type { BuildVariables } from "./workers-builds"

export interface BuildVariablesPlan {
  variables: BuildVariables
  missing: string[]
}

function variablesOf(
  build: BuildConfig | undefined,
  values: Record<string, string>
): BuildVariables {
  return Object.fromEntries([
    ...Object.entries(build?.vars ?? {}).map(([key, value]) => [
      key,
      { value, is_secret: false },
    ]),
    ...(build?.public ?? []).map((key) => [
      key,
      { value: values[key] ?? "", is_secret: false },
    ]),
    ...(build?.secrets ?? []).map((key) => [
      key,
      { value: values[key] ?? "", is_secret: true },
    ]),
  ])
}

function isLiteralVar(config: RcConfig, app: string, key: string): boolean {
  return [config.build, config.apps[app]?.build].some(
    (build) => build?.vars?.[key] !== undefined
  )
}

export function planBuildVariables(
  config: RcConfig,
  app: string,
  values: Record<string, string>
): BuildVariablesPlan {
  const variables = {
    ...variablesOf(config.build, values),
    ...variablesOf(config.apps[app]?.build, values),
  }

  return {
    variables,
    missing: Object.entries(variables)
      .filter(
        ([key, variable]) =>
          variable.value === "" && !isLiteralVar(config, app, key)
      )
      .map(([key]) => key),
  }
}

export function declaredBuildSecrets(config: RcConfig): string[] {
  return [config, ...Object.values(config.apps)].flatMap(({ build }) => [
    ...(build?.public ?? []),
    ...(build?.secrets ?? []),
  ])
}
