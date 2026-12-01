import { describe, it, expect } from "vitest"
import sitemap from "@/app/sitemap"
import robots from "@/app/robots"
import { SITE_URL } from "@/lib/seo/site"

describe("sitemap", () => {
  it("lists five real urls with no fragments", () => {
    const urls = sitemap().map((entry) => entry.url)
    expect(urls).toHaveLength(5)
    expect(urls.every((url) => url.startsWith(SITE_URL))).toBe(true)
    expect(urls.some((url) => url.includes("#"))).toBe(false)
    expect(new Set(urls).size).toBe(urls.length)
  })

  it("includes the guide hub and articles", () => {
    const urls = sitemap().map((entry) => entry.url)
    expect(urls).toContain(`${SITE_URL}/guide`)
    expect(urls).toContain(`${SITE_URL}/guide/travel-split-bill`)
  })
})

describe("robots", () => {
  it("blocks preview and auth routes while keeping the site crawlable", () => {
    const result = robots()
    const disallow = (result.rules as { disallow: string[] }).disallow
    expect(result.rules).toMatchObject({ allow: "/" })
    for (const path of ["/demo", "/brand-preview", "/debug", "/signin", "/signup", "/register"]) {
      expect(disallow).toContain(path)
    }
    expect(result.sitemap).toBe(`${SITE_URL}/sitemap.xml`)
  })
})
