export const AI_MODELS = {
  default: {
    id: "@cf/google/gemma-4-26b-a4b-it",
    label: "Gemma 4 26B",
    priceUsdPerMillionTokens: { input: 0.1, output: 0.3 },
  },
  alternative: {
    id: "@cf/deepseek-ai/deepseek-v4.1-flash-1017",
    label: "DeepSeek V4.1 Flash",
    priceUsdPerMillionTokens: { input: 0.3, output: 1.2 },
  },
} as const

export type AiModelKey = keyof typeof AI_MODELS

export type AiModelId = (typeof AI_MODELS)[AiModelKey]["id"]

export const AI_MODEL_IDS = Object.values(AI_MODELS).map(
  (model) => model.id
) as AiModelId[]

export const DEFAULT_AI_MODEL: AiModelId = AI_MODELS.default.id

export function isAiModelId(value: unknown): value is AiModelId {
  return (
    typeof value === "string" &&
    (AI_MODEL_IDS as readonly string[]).includes(value)
  )
}

export function aiModelOrDefault(value: unknown): AiModelId {
  return isAiModelId(value) ? value : DEFAULT_AI_MODEL
}

export interface AiRunOptions {
  gateway: { id: string }
}

export interface AiBinding {
  run(model: never, inputs: never, options?: AiRunOptions): Promise<unknown>
}

export interface AiEnv {
  AI: AiBinding
  AI_GATEWAY_ID: string
}

export interface AiMessage {
  role: "system" | "user" | "assistant"
  content: string
}

export interface AskAiOptions {
  messages: AiMessage[]
  model?: AiModelId
  maxTokens?: number
  temperature?: number
}

export class AiError extends Error {}

type RunFn = (
  model: string,
  inputs: Record<string, unknown>,
  options: AiRunOptions
) => Promise<unknown>

export async function runAi(
  env: AiEnv,
  inputs: Record<string, unknown>,
  model: AiModelId = DEFAULT_AI_MODEL
): Promise<unknown> {
  const gateway = env.AI_GATEWAY_ID.trim()

  if (!gateway) {
    throw new AiError(
      "AI_GATEWAY_ID manquant : chaque appel passe par l'AI Gateway du projet."
    )
  }

  const run = env.AI.run.bind(env.AI) as unknown as RunFn

  return run(model, inputs, { gateway: { id: gateway } })
}

export function aiText(output: unknown): string {
  if (typeof output === "string") {
    return output.trim()
  }

  const record = (output ?? {}) as {
    response?: unknown
    choices?: { message?: { content?: unknown } }[]
  }

  if (typeof record.response === "string") {
    return record.response.trim()
  }

  if (record.response && typeof record.response === "object") {
    return JSON.stringify(record.response)
  }

  const content = record.choices?.[0]?.message?.content

  return typeof content === "string" ? content.trim() : ""
}

export async function askAi(
  env: AiEnv,
  { messages, model, maxTokens = 1024, temperature = 0.2 }: AskAiOptions
): Promise<string> {
  const output = await runAi(
    env,
    { messages, max_tokens: maxTokens, temperature },
    model
  )
  const text = aiText(output)

  if (!text) {
    throw new AiError("Réponse vide du modèle.")
  }

  return text
}
