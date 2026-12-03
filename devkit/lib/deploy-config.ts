import {
  bindingsOf,
  placeholderIds,
  requiredSecrets,
  type WranglerConfig,
  type WranglerLevel,
} from "./wrangler"

export interface DeployConfigOptions {
  strict?: boolean
  file?: string
  optionalSecrets?: readonly string[]
  localOnlyBindings?: readonly string[]
}

export interface DeployConfigReport {
  errors: string[]
  warnings: string[]
}

function list(keys: string[]): string {
  return keys.join(", ")
}

function declaredKeys(level: WranglerLevel): Set<string> {
  return new Set([...Object.keys(level.vars ?? {}), ...requiredSecrets(level)])
}

function isEmptyVar(value: unknown): boolean {
  return typeof value === "string" && value.trim() === ""
}

export function checkDeployConfig(
  config: WranglerConfig,
  options: DeployConfigOptions = {}
): DeployConfigReport {
  const file = options.file ?? "wrangler.jsonc"
  const optional = new Set(options.optionalSecrets ?? [])
  const localOnly = new Set(options.localOnlyBindings ?? [])
  const errors: string[] = []
  const warnings: string[] = []
  const environments = Object.entries(config.env ?? {})

  if (environments.length === 0) {
    warnings.push(
      `${file} : aucun bloc env, le niveau haut est déployé tel quel. La convention veut le local au niveau haut et la prod dans env.production.`
    )
  }

  const localVars = config.vars ?? {}
  const localKeys = declaredKeys(config)
  const localBindings = new Map(
    bindingsOf(config).map((binding) => [binding.name, binding.kind])
  )

  for (const [target, level] of environments) {
    const where = `${file} [env.${target}]`
    const keys = declaredKeys(level)
    const bindings = new Set(bindingsOf(level).map((binding) => binding.name))

    if (!level.name) {
      errors.push(`${where} : pas de name.`)
    }

    const missingVars = [...localKeys].filter((key) => !keys.has(key))
    const missingRequired = missingVars.filter(
      (key) => !(isEmptyVar(localVars[key]) || optional.has(key))
    )
    const missingOptional = missingVars.filter(
      (key) => isEmptyVar(localVars[key]) && !optional.has(key)
    )

    if (missingRequired.length > 0) {
      errors.push(
        `${where} : ${list(missingRequired)} déclaré(s) au niveau local mais absent(s) des vars et de secrets.required (un environnement n'hérite pas des vars).`
      )
    }

    if (missingOptional.length > 0) {
      warnings.push(
        `${where} : ${list(missingOptional)} vide(s) en local mais ni dans les vars, ni dans secrets.required, ni dans optionalSecrets de l'app.`
      )
    }

    const extraVars = [...keys].filter((key) => !localKeys.has(key))

    if (extraVars.length > 0) {
      warnings.push(
        `${where} : ${list(extraVars)} absent(s) du niveau local (à déclarer, vide si optionnel, pour que le local les lise).`
      )
    }

    const missingBindings = [...localBindings.keys()].filter(
      (name) => !bindings.has(name) && !localOnly.has(name)
    )

    if (missingBindings.length > 0) {
      errors.push(
        `${where} : binding(s) ${list(missingBindings.map((name) => `${name} (${localBindings.get(name)})`))} absent(s) (un environnement n'hérite pas des bindings).`
      )
    }

    const extraBindings = [...bindings].filter(
      (name) => !localBindings.has(name)
    )

    if (extraBindings.length > 0) {
      warnings.push(
        `${where} : binding(s) ${list(extraBindings)} absent(s) du niveau local.`
      )
    }

    const deployedLocalOnly = [...bindings].filter((name) =>
      localOnly.has(name)
    )

    if (deployedLocalOnly.length > 0) {
      errors.push(
        `${where} : binding(s) ${list(deployedLocalOnly)} réservé(s) au local par localOnlyBindings, mais déclaré(s) dans ce déploiement.`
      )
    }

    const placeholders = placeholderIds(level)

    if (placeholders.length > 0) {
      ;(options.strict ? errors : warnings).push(
        `${where} : identifiants factices pour ${list(placeholders)} (crée les ressources et colle leurs ids).`
      )
    }
  }

  return { errors, warnings }
}
