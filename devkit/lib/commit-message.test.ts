import { describe, expect, test } from "bun:test"

import { HEADER_MAX_LENGTH, lintCommitMessage } from "./commit-message"

describe("lintCommitMessage", () => {
  test.each([
    "fix(dashboard): « Voir tout » mène à la bonne liste filtrée",
    "feat: add the vault export",
    "feat(api)!: drop the v0 routes",
    "chore: bump wrangler...",
    "refactor: rename `Eslint` config",
    "fix(app): le sélecteur d'organisation recharge la page",
    "docs: 2FA setup",
  ])("accepts %p", (message) => {
    expect(lintCommitMessage(message)).toEqual([])
  })

  test.each([
    ["feature: add x", "le type doit être l'un de"],
    ["Fix: add x", "le type doit être en minuscules"],
    ["fix: ", "le sujet est vide"],
    ["add the vault export", "le type est vide"],
    ["fix: refuse an expired invite.", "ne se termine pas par un point"],
    ["feat: Add New Feature", "start-case"],
    ["feat: AddNewFeature", "start-case"],
    ["feat: ADD THE EXPORT", "start-case"],
    [
      `fix: ${"a".repeat(HEADER_MAX_LENGTH)}`,
      `ne doit pas dépasser ${HEADER_MAX_LENGTH} caractères`,
    ],
  ])("rejects %p", (message, expected) => {
    expect(lintCommitMessage(message).join("\n")).toContain(expected)
  })

  test("only lints the header", () => {
    expect(
      lintCommitMessage(
        "fix: refuse an expired invite\n\nThe Body May Say Anything.\n"
      )
    ).toEqual([])
  })

  test("ignores git comments and everything below the scissors line", () => {
    const message = [
      "# Please enter the commit message",
      "fix: refuse an expired invite",
      "# ------------------------ >8 ------------------------",
      "Not A Header.",
    ].join("\n")

    expect(lintCommitMessage(message)).toEqual([])
  })

  test.each([
    "Merge branch 'main' into feature",
    'Revert "feat: add the vault export"',
    "fixup! feat: add the vault export",
  ])("lets the message git generates through: %p", (message) => {
    expect(lintCommitMessage(message)).toEqual([])
  })
})
