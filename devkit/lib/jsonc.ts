function skipString(source: string, start: number): number {
  let index = start + 1

  while (index < source.length && source[index] !== '"') {
    index += source[index] === "\\" ? 2 : 1
  }

  return index + 1
}

function skipComment(source: string, start: number): number {
  if (source[start + 1] === "/") {
    const end = source.indexOf("\n", start)

    return end === -1 ? source.length : end
  }

  const end = source.indexOf("*/", start + 2)

  if (end === -1) {
    throw new SyntaxError(`Unterminated block comment at offset ${start}`)
  }

  return end + 2
}

function isCommentStart(source: string, index: number): boolean {
  return (
    source[index] === "/" &&
    (source[index + 1] === "/" || source[index + 1] === "*")
  )
}

function nextSignificant(source: string, start: number): string | undefined {
  let index = start

  while (index < source.length) {
    if (isCommentStart(source, index)) {
      index = skipComment(source, index)
      continue
    }

    const char = source[index] ?? ""

    if (!/\s/.test(char)) {
      return char
    }

    index += 1
  }

  return undefined
}

export function stripJsonc(source: string): string {
  let out = ""
  let index = 0

  while (index < source.length) {
    const char = source[index]

    if (char === '"') {
      const end = skipString(source, index)

      out += source.slice(index, end)
      index = end
      continue
    }

    if (isCommentStart(source, index)) {
      index = skipComment(source, index)
      continue
    }

    if (char === ",") {
      const next = nextSignificant(source, index + 1)

      if (next === "}" || next === "]") {
        index += 1
        continue
      }
    }

    out += char
    index += 1
  }

  return out
}

export function parseJsonc<T = unknown>(source: string): T {
  return JSON.parse(stripJsonc(source)) as T
}
