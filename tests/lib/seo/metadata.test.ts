import { describe, it, expect, vi, afterEach } from "vitest"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("rootMetadata", () => {
  it("omits verification when the env var is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", "")
    vi.resetModules()
    const { rootMetadata } = await import("@/lib/seo/metadata")
    expect(rootMetadata().verification).toBeUndefined()
  })

  it("includes google verification when the env var is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", "abc123")
    vi.resetModules()
    const { rootMetadata } = await import("@/lib/seo/metadata")
    expect(rootMetadata().verification).toEqual({ google: "abc123" })
  })

  it("keeps canonical, og image and drops the fake twitter handle", async () => {
    const { rootMetadata } = await import("@/lib/seo/metadata")
    const metadata = rootMetadata()
    expect(metadata.alternates?.canonical).toBe("/")
    expect(metadata.openGraph?.images).toEqual([
      expect.objectContaining({ url: "/og-image.png", width: 1200, height: 630 }),
    ])
    expect(metadata.twitter).not.toHaveProperty("creator")
  })
})

describe("guideMetadata", () => {
  it("sets per-page canonical, title and article openGraph", async () => {
    const { guideMetadata } = await import("@/lib/seo/metadata")
    const metadata = guideMetadata({
      title: "旅遊分帳怎麼算",
      description: "範例說明",
      path: "/guide/travel-split-bill",
      publishedAt: "2026-12-01",
    })
    expect(metadata.title).toBe("旅遊分帳怎麼算")
    expect(metadata.alternates?.canonical).toBe("/guide/travel-split-bill")
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      url: "/guide/travel-split-bill",
      publishedTime: "2026-12-01",
    })
  })

  it("falls back to publishedAt for modifiedTime", async () => {
    const { guideMetadata } = await import("@/lib/seo/metadata")
    const metadata = guideMetadata({
      title: "t",
      description: "d",
      path: "/guide/x",
      publishedAt: "2026-12-01",
    })
    expect(metadata.openGraph).toMatchObject({ modifiedTime: "2026-12-01" })
  })
})
