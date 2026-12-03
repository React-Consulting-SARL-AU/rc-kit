import { describe, expect, test } from "bun:test"

import {
  AI_MODELS,
  AiError,
  aiModelOrDefault,
  aiText,
  askAi,
  DEFAULT_AI_MODEL,
  isAiModelId,
  runAi,
} from "./ai.ts"

function fakeEnv(output: unknown, gateway = "tst-ai-gateway-prod") {
  const calls: unknown[][] = []
  const env = {
    AI: {
      run: async (...args: unknown[]) => {
        calls.push(args)

        return output
      },
    },
    AI_GATEWAY_ID: gateway,
  }

  return { env, calls }
}

describe("modèles", () => {
  test("Gemma 4 par défaut, DeepSeek V4.1 en alternative", () => {
    expect(DEFAULT_AI_MODEL).toBe("@cf/google/gemma-4-26b-a4b-it")
    expect(AI_MODELS.alternative.id).toBe(
      "@cf/deepseek-ai/deepseek-v4.1-flash-1017"
    )
  })

  test("un ancien modèle retombe sur le modèle par défaut", () => {
    expect(isAiModelId("@cf/zai-org/glm-5.3-flash")).toBe(false)
    expect(aiModelOrDefault("@cf/zai-org/glm-5.3-flash")).toBe(DEFAULT_AI_MODEL)
    expect(aiModelOrDefault(AI_MODELS.alternative.id)).toBe(
      AI_MODELS.alternative.id
    )
  })
})

describe("runAi", () => {
  test("passe toujours par l'AI Gateway du projet", async () => {
    const { env, calls } = fakeEnv({ response: "ok" })

    await runAi(env, { prompt: "x" })

    expect(calls).toEqual([
      [
        DEFAULT_AI_MODEL,
        { prompt: "x" },
        { gateway: { id: "tst-ai-gateway-prod" } },
      ],
    ])
  })

  test("refuse un appel sans gateway", async () => {
    const { env } = fakeEnv({ response: "ok" }, " ")

    await expect(runAi(env, {})).rejects.toBeInstanceOf(AiError)
  })
})

describe("aiText", () => {
  test("lit les deux formats de sortie", () => {
    expect(aiText({ response: " a " })).toBe("a")
    expect(aiText({ choices: [{ message: { content: "b\n" } }] })).toBe("b")
    expect(aiText({ response: { ok: true } })).toBe('{"ok":true}')
    expect(aiText(null)).toBe("")
  })
})

describe("askAi", () => {
  test("envoie les messages et renvoie le texte", async () => {
    const { env, calls } = fakeEnv({
      choices: [{ message: { content: "Bonjour" } }],
    })

    const text = await askAi(env, {
      messages: [{ role: "user", content: "Salut" }],
      model: AI_MODELS.alternative.id,
      maxTokens: 50,
    })

    expect(text).toBe("Bonjour")
    expect(calls[0]?.[0]).toBe(AI_MODELS.alternative.id)
    expect(calls[0]?.[1]).toEqual({
      messages: [{ role: "user", content: "Salut" }],
      max_tokens: 50,
      temperature: 0.2,
    })
  })

  test("une réponse vide est une erreur", async () => {
    const { env } = fakeEnv({ response: "" })

    await expect(
      askAi(env, { messages: [{ role: "user", content: "x" }] })
    ).rejects.toBeInstanceOf(AiError)
  })
})
