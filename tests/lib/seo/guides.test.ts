import { describe, it, expect } from "vitest"
import { GUIDES, guidePath, getGuide } from "@/lib/seo/guides"

describe("guide registry", () => {
  it("has three unique guide slugs", () => {
    expect(GUIDES).toHaveLength(3)
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(3)
  })

  it("builds guide paths", () => {
    expect(guidePath("travel-split-bill")).toBe("/guide/travel-split-bill")
  })

  it("looks up a guide by slug", () => {
    expect(getGuide("line-group-split").slug).toBe("line-group-split")
  })
})
