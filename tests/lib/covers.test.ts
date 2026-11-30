import { describe, it, expect } from "vitest"
import {
  PRESET_COVERS,
  parseCover,
  getPresetCover,
  createCoverString,
} from "@/lib/covers"

describe("Covers Utilities (lib/covers.ts)", () => {
  describe("PRESET_COVERS constant", () => {
    it("should have 12 preset covers", () => {
      expect(PRESET_COVERS).toHaveLength(12)
    })

    it("should have id, name, gradient, and emoji for each cover", () => {
      PRESET_COVERS.forEach((cover) => {
        expect(cover.id).toBeDefined()
        expect(cover.name).toBeDefined()
        expect(cover.gradient).toBeDefined()
        expect(cover.emoji).toBeDefined()
      })
    })

    it("should include expected cover names", () => {
      const names = PRESET_COVERS.map((c) => c.name)
      expect(names).toContain("經典")
      expect(names).toContain("海灘度假")
      expect(names).toContain("山林探險")
      expect(names).toContain("城市漫遊")
    })

    it("preset ids should be unique", () => {
      const ids = PRESET_COVERS.map((c) => c.id)
      expect(new Set(ids).size).toBe(ids.length)
    })
  })

  describe("parseCover function", () => {
    it("should return none type for null", () => {
      expect(parseCover(null)).toEqual({ type: "none" })
    })

    it("should return none type for undefined", () => {
      expect(parseCover(undefined)).toEqual({ type: "none" })
    })

    it("should return none type for empty string", () => {
      expect(parseCover("")).toEqual({ type: "none" })
    })

    it("should parse preset cover string", () => {
      expect(parseCover("preset:1")).toEqual({
        type: "preset",
        presetId: "1",
      })
    })

    it("should parse preset cover with any id", () => {
      expect(parseCover("preset:abc123")).toEqual({
        type: "preset",
        presetId: "abc123",
      })
    })

    it("should parse custom URL as custom type", () => {
      const url = "https://example.com/image.jpg"
      expect(parseCover(url)).toEqual({
        type: "custom",
        customUrl: url,
      })
    })

    it("should parse base64 string as custom type", () => {
      const base64 = "data:image/jpeg;base64,/9j/4AAQ..."
      expect(parseCover(base64)).toEqual({
        type: "custom",
        customUrl: base64,
      })
    })
  })

  describe("getPresetCover function", () => {
    it("should return preset cover for valid id", () => {
      const cover = getPresetCover("1")
      expect(cover).toBeDefined()
      expect(cover?.name).toBe("經典")
      expect(cover?.emoji).toBe("logo")
    })

    it("should return undefined for invalid id", () => {
      expect(getPresetCover("invalid")).toBeUndefined()
      expect(getPresetCover("999")).toBeUndefined()
    })

    it("should return correct cover for each id", () => {
      expect(getPresetCover("2")?.name).toBe("海灘度假")
      expect(getPresetCover("3")?.name).toBe("山林探險")
      expect(getPresetCover("4")?.name).toBe("城市漫遊")
      expect(getPresetCover("5")?.name).toBe("美食之旅")
      expect(getPresetCover("6")?.name).toBe("飛行旅程")
    })
  })

  describe("createCoverString function", () => {
    it("should create preset string", () => {
      expect(createCoverString("preset", "1")).toBe("preset:1")
      expect(createCoverString("preset", "abc")).toBe("preset:abc")
    })

    it("should return value directly for custom type", () => {
      const url = "https://example.com/image.jpg"
      expect(createCoverString("custom", url)).toBe(url)
    })

    it("should return base64 directly for custom type", () => {
      const base64 = "data:image/jpeg;base64,/9j/4AAQ..."
      expect(createCoverString("custom", base64)).toBe(base64)
    })
  })

  describe("integration: create and parse", () => {
    it("should round-trip preset cover", () => {
      const parsed = parseCover(createCoverString("preset", "2"))
      expect(parsed).toEqual({ type: "preset", presetId: "2" })
    })

    it("should round-trip custom cover", () => {
      const customUrl = "https://example.com/my-image.jpg"
      expect(parseCover(createCoverString("custom", customUrl))).toEqual({
        type: "custom",
        customUrl,
      })
    })
  })
})

describe("icon covers", () => {
  it("parses icon:<id>;color:<id>", () => {
    expect(parseCover("icon:leaf;color:lake")).toEqual({
      type: "icon",
      iconId: "leaf",
      colorId: "lake",
    })
  })

  it("treats malformed icon strings as none", () => {
    expect(parseCover("icon:")).toEqual({ type: "none" })
    expect(parseCover("icon:leaf")).toEqual({ type: "none" })
    expect(parseCover("icon:Leaf!;color:teal")).toEqual({ type: "none" })
  })

  it("keeps existing formats unchanged", () => {
    expect(parseCover("preset:1")).toEqual({ type: "preset", presetId: "1" })
    expect(parseCover("data:image/png;base64,AAA")).toEqual({
      type: "custom",
      customUrl: "data:image/png;base64,AAA",
    })
  })
})
