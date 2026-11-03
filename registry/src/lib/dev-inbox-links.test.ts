import { describe, expect, it } from "bun:test"
import { extractActionLinks } from "./dev-inbox-links"

describe("extractActionLinks", () => {
  it("keeps the sign-in links, once each, labelled by their anchor", () => {
    const html =
      '<a href="http://localhost:3000/api/auth/magic-link/verify?token=abc&amp;x=1">&#8202;Me connecter&#x200A;</a>' +
      '<a href="http://localhost:3000/">Site</a>'
    const text =
      "Lien : http://localhost:3000/api/auth/magic-link/verify?token=abc&x=1"

    expect(extractActionLinks(html, text)).toEqual([
      {
        href: "http://localhost:3000/api/auth/magic-link/verify?token=abc&x=1",
        label: "Me connecter",
      },
    ])
  })

  it("falls back to bare links in the text body", () => {
    expect(
      extractActionLinks(null, "Open https://example.com/auth/invitation/xyz")
    ).toEqual([
      {
        href: "https://example.com/auth/invitation/xyz",
        label: "https://example.com/auth/invitation/xyz",
      },
    ])
  })
})
