import { describe, it, expect, vi, afterEach } from "vitest"
import { SITE_URL, SITE_NAME, absoluteUrl } from "@/lib/seo/site"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("site constants", () => {
  it("exposes the brand name", () => {
    expect(SITE_NAME).toBe("Wander Wallet")
  })

  it("builds absolute urls for root, with and without slashes", () => {
    expect(absoluteUrl()).toBe(SITE_URL)
    expect(absoluteUrl("/")).toBe(SITE_URL)
    expect(absoluteUrl("guide")).toBe(`${SITE_URL}/guide`)
    expect(absoluteUrl("/guide/travel-split-bill")).toBe(`${SITE_URL}/guide/travel-split-bill`)
  })

  it("trims trailing slashes from NEXT_PUBLIC_SITE_URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com///")
    vi.resetModules()
    const site = await import("@/lib/seo/site")
    expect(site.SITE_URL).toBe("https://example.com")
  })

  it("falls back to the vercel domain and leaves verification undefined", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", "  ")
    vi.resetModules()
    const site = await import("@/lib/seo/site")
    expect(site.SITE_URL).toBe("https://wander-wallet-app.vercel.app")
    expect(site.GOOGLE_SITE_VERIFICATION).toBeUndefined()
  })
})
