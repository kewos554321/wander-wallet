import { describe, it, expect } from "vitest"
import sharp from "sharp"
import path from "node:path"

const ogPath = path.resolve(process.cwd(), "public/og-image.png")

describe("open graph image", () => {
  it("ships a 1200x630 og image", async () => {
    const meta = await sharp(ogPath).metadata()
    expect(meta.width).toBe(1200)
    expect(meta.height).toBe(630)
    expect(meta.format).toBe("png")
  })
})
