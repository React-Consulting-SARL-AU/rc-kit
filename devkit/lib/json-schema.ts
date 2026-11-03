export interface JsonSchema {
  $ref?: string
  $defs?: Record<string, JsonSchema>
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  properties?: Record<string, JsonSchema>
  required?: string[]
  additionalProperties?: boolean | JsonSchema
  propertyNames?: JsonSchema
  minProperties?: number
  items?: JsonSchema
  uniqueItems?: boolean
  minItems?: number
  minLength?: number
  pattern?: string
  [keyword: string]: unknown
}

export interface SchemaError {
  path: string
  message: string
}

function typeOf(value: unknown): string {
  if (value === null) {
    return "null"
  }

  if (Array.isArray(value)) {
    return "array"
  }

  if (typeof value === "number" && Number.isInteger(value)) {
    return "integer"
  }

  return typeof value
}

function matchesType(value: unknown, expected: string): boolean {
  const actual = typeOf(value)

  return actual === expected || (expected === "number" && actual === "integer")
}

function resolveRef(root: JsonSchema, ref: string): JsonSchema {
  const prefix = "#/$defs/"
  const target = ref.startsWith(prefix)
    ? root.$defs?.[ref.slice(prefix.length)]
    : undefined

  if (!target) {
    throw new Error(`Unsupported $ref ${ref}`)
  }

  return target
}

function pointer(path: string, key: string | number): string {
  return `${path}/${String(key).replaceAll("~", "~0").replaceAll("/", "~1")}`
}

function validateObject(
  value: Record<string, unknown>,
  schema: JsonSchema,
  root: JsonSchema,
  path: string,
  errors: SchemaError[]
): void {
  const keys = Object.keys(value)

  for (const key of schema.required ?? []) {
    if (!(key in value)) {
      errors.push({ path, message: `propriété requise « ${key} » absente` })
    }
  }

  if (
    schema.minProperties !== undefined &&
    keys.length < schema.minProperties
  ) {
    errors.push({
      path,
      message: `au moins ${schema.minProperties} propriété(s) attendue(s)`,
    })
  }

  for (const key of keys) {
    const childPath = pointer(path, key)

    if (schema.propertyNames) {
      validateNode(key, schema.propertyNames, root, childPath, errors)
    }

    const property = schema.properties?.[key]

    if (property) {
      validateNode(value[key], property, root, childPath, errors)
      continue
    }

    if (schema.additionalProperties === false) {
      errors.push({ path: childPath, message: "propriété inconnue" })
    } else if (typeof schema.additionalProperties === "object") {
      validateNode(
        value[key],
        schema.additionalProperties,
        root,
        childPath,
        errors
      )
    }
  }
}

function validateArray(
  value: unknown[],
  schema: JsonSchema,
  root: JsonSchema,
  path: string,
  errors: SchemaError[]
): void {
  if (schema.minItems !== undefined && value.length < schema.minItems) {
    errors.push({
      path,
      message: `au moins ${schema.minItems} élément(s) attendu(s)`,
    })
  }

  if (schema.uniqueItems) {
    const seen = new Set(value.map((item) => JSON.stringify(item)))

    if (seen.size !== value.length) {
      errors.push({ path, message: "éléments en double" })
    }
  }

  if (schema.items) {
    for (const [index, item] of value.entries()) {
      validateNode(item, schema.items, root, pointer(path, index), errors)
    }
  }
}

function validateString(
  value: string,
  schema: JsonSchema,
  path: string,
  errors: SchemaError[]
): void {
  if (schema.minLength !== undefined && value.length < schema.minLength) {
    errors.push({ path, message: "chaîne vide" })
  }

  if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) {
    errors.push({
      path,
      message: `« ${value} » ne respecte pas ${schema.pattern}`,
    })
  }
}

function validateNode(
  value: unknown,
  schema: JsonSchema,
  root: JsonSchema,
  path: string,
  errors: SchemaError[]
): void {
  if (schema.$ref) {
    validateNode(value, resolveRef(root, schema.$ref), root, path, errors)
    return
  }

  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type]

    if (!types.some((type) => matchesType(value, type))) {
      errors.push({
        path,
        message: `type ${types.join(" | ")} attendu, ${typeOf(value)} trouvé`,
      })
      return
    }
  }

  if (schema.enum && !schema.enum.some((option) => option === value)) {
    errors.push({
      path,
      message: `valeur attendue parmi ${schema.enum.map((option) => JSON.stringify(option)).join(", ")}`,
    })
  }

  if ("const" in schema && schema.const !== value) {
    errors.push({
      path,
      message: `valeur attendue ${JSON.stringify(schema.const)}`,
    })
  }

  if (typeOf(value) === "object") {
    validateObject(value as Record<string, unknown>, schema, root, path, errors)
  } else if (Array.isArray(value)) {
    validateArray(value, schema, root, path, errors)
  } else if (typeof value === "string") {
    validateString(value, schema, path, errors)
  }
}

export function validateSchema(
  value: unknown,
  schema: JsonSchema
): SchemaError[] {
  const errors: SchemaError[] = []

  validateNode(value, schema, schema, "", errors)

  return errors
}
