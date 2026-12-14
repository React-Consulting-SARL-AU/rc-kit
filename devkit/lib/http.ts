export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>

const REQUEST_TIMEOUT_MS = 30_000

export async function requestJson<T>(
  fetcher: Fetcher,
  url: string,
  init: RequestInit
): Promise<{ status: number; body: T | null }> {
  const response = await fetcher(url, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const body = (await response.json().catch(() => null)) as T | null

  return { status: response.status, body }
}
