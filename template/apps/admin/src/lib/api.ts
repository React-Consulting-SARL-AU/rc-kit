import { createApiClient } from "@tpl/api/client"

// Same origin in every environment: the admin Worker serves `/api/*` itself.
export const api = createApiClient(
  typeof window === "undefined" ? "http://localhost" : window.location.origin
).api

interface TEdenResult<T> {
  data: T | null
  error: { status: unknown; value: unknown } | null
}

export class ApiRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

function messageOf(value: unknown): string {
  if (value && typeof value === "object" && "message" in value) {
    return String(value.message)
  }

  return "La requête a échoué."
}

/** Unwraps an Eden response so TanStack Query sees a thrown error instead of `{ error }`. */
export async function unwrap<T>(request: Promise<TEdenResult<T>>): Promise<T> {
  const { data, error } = await request

  if (error) {
    throw new ApiRequestError(messageOf(error.value), Number(error.status))
  }

  return data as T
}
