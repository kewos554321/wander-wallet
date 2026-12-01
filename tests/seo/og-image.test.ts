import { describe, it, expect, vi, afterEach } from "vitest"
import sharp from "sharp"
import path from "node:path"

const ogPath = path.resolve(process.cwd(), "public/og-image.png")

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("open graph image", () => {
  it("ships a 1200x630 og image", async () => {
    const meta = await sharp(ogPath).metadata()
    expect(meta.width).toBe(1200)
    expect(meta.height).toBe(630)
    expect(meta.format).toBe("png")
  })

  it("prints the configured site host instead of a hardcoded domain", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://wanderwallet.tw")
    vi.resetModules()
    const { buildSvg } = await import("../../scripts/generate-og-image.mjs")
    const svg = buildSvg()
    expect(svg).toContain("wanderwallet.tw")
    expect(svg).not.toContain("wander-wallet-app.vercel.app")
  })

  it("falls back to the default host when the env var is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    vi.resetModules()
    const { buildSvg } = await import("../../scripts/generate-og-image.mjs")
    expect(buildSvg()).toContain("wander-wallet-app.vercel.app")
  })
})
