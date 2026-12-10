export const COMMIT_TYPES = [
  "build",
  "chore",
  "ci",
  "docs",
  "feat",
  "fix",
  "perf",
  "refactor",
  "revert",
  "style",
  "test",
] as const

export const HEADER_MAX_LENGTH = 200

const HEADER_RE = /^(\w*)(?:\((.*)\))?!?: (.*)$/
const SCISSORS_LINE = "# ------------------------ >8 ------------------------"
const GENERATED_MESSAGE_RES = [
  /^((Merge pull request)|(Merge (.*?) into (.*?)|(Merge branch (.*?)))(?:\r?\n)*$)/m,
  /^(Merge tag (.*?))(?:\r?\n)*$/m,
  /^(R|r)evert (.*)/,
  /^(R|r)eapply (.*)/,
  /^(amend|fixup|squash)!/,
  /^(Merged (.*?)(in|into) (.*)|Merged PR (.*): (.*))/,
  /^Merge remote-tracking branch(\s*)(.*)/,
  /^Automatic merge(.*)/,
  /^Auto-merged (.*?) into (.*)/,
]
const QUOTED_SEGMENT_RE = /`.*?`|".*?"|'.*?'/g
const STARTS_WITH_CASED_LETTER_RE = /^[\p{Ll}\p{Lu}\p{Lt}]/iu
const STARTS_WITH_DIGIT_RE = /^\d/
const WORD_RE = /\p{Lu}+(?=\p{Lu}\p{Ll})|\p{Lu}?\p{Ll}+|\p{Lu}+|\p{L}+|\p{N}+/gu
const APOSTROPHE_RE = /['’]/g
const COMBINING_MARK_RE = /\p{M}/gu

function stripGitComments(message: string): string {
  const [beforeScissors = ""] = message.split(SCISSORS_LINE)

  return beforeScissors
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .join("\n")
    .trim()
}

function isGeneratedMessage(message: string): boolean {
  return GENERATED_MESSAGE_RES.some((pattern) => pattern.test(message))
}

function words(text: string): string[] {
  const plain = text
    .normalize("NFD")
    .replace(COMBINING_MARK_RE, "")
    .replace(APOSTROPHE_RE, "")

  return plain.match(WORD_RE) ?? []
}

function upperFirst(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

function toStartCase(text: string): string {
  return words(text).map(upperFirst).join(" ")
}

function toPascalCase(text: string): string {
  return words(text)
    .map((word) => upperFirst(word.toLowerCase()))
    .join("")
}

function subjectHasForbiddenCase(subject: string): boolean {
  if (!STARTS_WITH_CASED_LETTER_RE.test(subject)) {
    return false
  }

  const input = subject.replace(QUOTED_SEGMENT_RE, "").trim()

  return [toStartCase, toPascalCase, (text: string) => text.toUpperCase()].some(
    (toCase) => {
      const transformed = toCase(input)

      return (
        transformed === "" ||
        STARTS_WITH_DIGIT_RE.test(transformed) ||
        transformed === input
      )
    }
  )
}

function headerErrors(header: string): string[] {
  const errors: string[] = []

  if (header.length > HEADER_MAX_LENGTH) {
    errors.push(
      `l'en-tête ne doit pas dépasser ${HEADER_MAX_LENGTH} caractères (${header.length} ici)`
    )
  }

  const [, type = "", , subject = ""] = header.match(HEADER_RE) ?? []

  if (type) {
    if (type !== type.toLowerCase()) {
      errors.push("le type doit être en minuscules")
    }

    if (!(COMMIT_TYPES as readonly string[]).includes(type)) {
      errors.push(`le type doit être l'un de [${COMMIT_TYPES.join(", ")}]`)
    }
  } else {
    errors.push("le type est vide")
  }

  if (!subject) {
    errors.push("le sujet est vide")

    return errors
  }

  if (subjectHasForbiddenCase(subject)) {
    errors.push(
      "le sujet ne doit pas être en start-case, PascalCase ni en majuscules"
    )
  }

  if (header.endsWith(".") && !header.endsWith("...")) {
    errors.push("le sujet ne se termine pas par un point")
  }

  return errors
}

export function lintCommitMessage(rawMessage: string): string[] {
  const message = stripGitComments(rawMessage)

  if (isGeneratedMessage(message)) {
    return []
  }

  const [header = ""] = message.split("\n")

  return headerErrors(header)
}
