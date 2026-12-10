import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises"
import path from "node:path"

import type { I18nConfig, I18nOutput, I18nSource } from "./config"

export const DEFAULT_MESSAGES_DIR = "packages/i18n/messages"

type JsonObject = Record<string, unknown>

export interface MergeOptions {
  root: string
  config: I18nConfig
  check?: boolean
  force?: boolean
}

export interface MergeResult {
  stale: string[]
  written: string[]
}

function isObject(value: unknown): value is JsonObject {
  return Boolean(value && typeof value === "object" && !Array.isArray(value))
}

function mergeObjects(target: JsonObject, source: JsonObject): JsonObject {
  for (const [key, value] of Object.entries(source)) {
    const current = target[key]

    target[key] =
      isObject(current) && isObject(value)
        ? mergeObjects({ ...current }, value)
        : value
  }

  return target
}

async function readJsonObject(filePath: string): Promise<JsonObject> {
  const parsed = JSON.parse(await readFile(filePath, "utf8")) as unknown

  if (!isObject(parsed)) {
    throw new Error(`${filePath} doit contenir un objet JSON.`)
  }

  return parsed
}

async function readTextOrEmpty(target: string): Promise<string> {
  try {
    return await readFile(target, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return ""
    }

    throw error
  }
}

async function mergeMessageDirectory(directory: string): Promise<JsonObject> {
  const result: JsonObject = {}
  const entries = await readdir(directory, { withFileTypes: true })
  const indexEntry = entries.find(
    (entry) => entry.isFile() && entry.name === "index.json"
  )

  if (indexEntry) {
    mergeObjects(
      result,
      await readJsonObject(path.join(directory, indexEntry.name))
    )
  }

  const directories = entries
    .filter((entry) => entry.isDirectory())
    .toSorted((left, right) => left.name.localeCompare(right.name))

  for (const entry of directories) {
    result[entry.name] = await mergeMessageDirectory(
      path.join(directory, entry.name)
    )
  }

  return result
}

function withExtraSource(
  messages: JsonObject,
  source: I18nSource,
  extra: JsonObject
): JsonObject {
  if (!source.namespace) {
    return mergeObjects({ ...messages }, extra)
  }

  const current = messages[source.namespace]

  return {
    ...messages,
    [source.namespace]: mergeObjects(
      isObject(current) ? { ...current } : {},
      extra
    ),
  }
}

async function mergeLocale(
  options: MergeOptions,
  locale: string
): Promise<JsonObject> {
  const messagesRoot = path.resolve(
    options.root,
    options.config.messages ?? DEFAULT_MESSAGES_DIR
  )
  let messages = await mergeMessageDirectory(path.join(messagesRoot, locale))

  for (const source of options.config.extraSources ?? []) {
    const extra = await readJsonObject(
      path.resolve(options.root, source.directory, `${locale}.json`)
    )

    messages = withExtraSource(messages, source, extra)
  }

  return messages
}

function pickNamespaces(messages: JsonObject, output: I18nOutput): JsonObject {
  if (output.include) {
    return Object.fromEntries(
      output.include
        .filter((namespace) => namespace in messages)
        .map((namespace) => [namespace, messages[namespace]])
    )
  }

  const excluded = new Set(output.exclude ?? [])

  return Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => !excluded.has(namespace))
  )
}

function serialize(value: JsonObject): string {
  return `${JSON.stringify(value, null, 2)}\n`
}

async function newestSourceMtime(directory: string): Promise<number> {
  const directoryMtime = (await stat(directory)).mtimeMs
  const entries = await readdir(directory, { withFileTypes: true })
  const mtimes = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name)

      if (entry.isDirectory()) {
        return newestSourceMtime(entryPath)
      }

      return entry.isFile() && entry.name === "index.json"
        ? (await stat(entryPath)).mtimeMs
        : 0
    })
  )

  return Math.max(directoryMtime, ...mtimes)
}

async function oldestTargetMtime(paths: string[]): Promise<number | undefined> {
  let oldest = Number.POSITIVE_INFINITY

  for (const target of paths) {
    try {
      oldest = Math.min(oldest, (await stat(target)).mtimeMs)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return undefined
      }

      throw error
    }
  }

  return oldest
}

function targetsOf(options: MergeOptions, locale: string): string[] {
  return options.config.outputs.map((output) =>
    path.resolve(options.root, output.path, `messages-${locale}.json`)
  )
}

async function isUpToDate(
  options: MergeOptions,
  locale: string
): Promise<boolean> {
  const messagesRoot = path.resolve(
    options.root,
    options.config.messages ?? DEFAULT_MESSAGES_DIR
  )
  const extraMtimes = await Promise.all(
    (options.config.extraSources ?? []).map(
      async (source) =>
        (
          await stat(
            path.resolve(options.root, source.directory, `${locale}.json`)
          )
        ).mtimeMs
    )
  )
  const newestSource = Math.max(
    await newestSourceMtime(path.join(messagesRoot, locale)),
    ...extraMtimes
  )
  const oldestTarget = await oldestTargetMtime(targetsOf(options, locale))

  return oldestTarget !== undefined && newestSource <= oldestTarget
}

export async function mergeCatalogs(
  options: MergeOptions
): Promise<MergeResult> {
  const result: MergeResult = { stale: [], written: [] }

  for (const locale of options.config.locales) {
    if (
      !(options.check || options.force) &&
      (await isUpToDate(options, locale))
    ) {
      continue
    }

    const messages = await mergeLocale(options, locale)
    const targets = targetsOf(options, locale)

    for (const [index, output] of options.config.outputs.entries()) {
      const target = targets[index] ?? ""
      const content = serialize(pickNamespaces(messages, output))
      const label = path.relative(options.root, target)

      if (options.check) {
        if ((await readTextOrEmpty(target)) !== content) {
          result.stale.push(label)
        }

        continue
      }

      await mkdir(path.dirname(target), { recursive: true })
      await writeFile(target, content)
      result.written.push(label)
    }
  }

  return result
}
