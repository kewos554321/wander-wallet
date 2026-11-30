import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

// Mock R2
vi.mock("@/lib/r2", () => ({
  uploadToR2: vi.fn(),
  getPublicUrl: vi.fn(),
}))

import { uploadToR2, getPublicUrl } from "@/lib/r2"
import { POST } from "@/app/api/admin/upload/route"

/**
 * jsdom's FormData/File are a different realm from the one undici's multipart
 * parser expects, so building a real NextRequest body fails before the route
 * runs. The route only reads `formData().get()` and `file.type/arrayBuffer()`,
 * so a tiny stand-in exercises the same logic without the realm mismatch.
 */
function requestWith(fields: Record<string, unknown>): NextRequest {
  return {
    formData: async () => ({
      get: (key: string) => fields[key] ?? null,
    }),
  } as unknown as NextRequest
}

function fakeImage(type: string) {
  return { type, arrayBuffer: async () => new ArrayBuffer(8) }
}

describe("Admin Upload API", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("POST /api/admin/upload", () => {
    it("should return 400 if no file provided", async () => {
      const response = await POST(requestWith({}))
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe("請選擇檔案")
    })

    it("should return 400 if file is not an image", async () => {
      const response = await POST(
        requestWith({ file: fakeImage("application/pdf") })
      )
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe("僅支援圖片格式")
    })

    it("should upload the image to R2 under the ad folder and return its url", async () => {
      vi.mocked(getPublicUrl).mockImplementation((key) => `https://cdn.example.com/${key}`)

      const response = await POST(requestWith({ file: fakeImage("image/jpeg") }))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(uploadToR2).toHaveBeenCalledWith(
        expect.stringMatching(/^ad\/\d+-[a-z0-9]+\.jpg$/),
        expect.any(Buffer),
        "image/jpeg"
      )

      const key = vi.mocked(uploadToR2).mock.calls[0][0]
      expect(data).toEqual({
        url: `https://cdn.example.com/${key}`,
        key,
      })
    })

    it("should pick the file extension from the content type", async () => {
      vi.mocked(getPublicUrl).mockImplementation((key) => `https://cdn.example.com/${key}`)

      await POST(requestWith({ file: fakeImage("image/png") }))

      expect(uploadToR2).toHaveBeenCalledWith(
        expect.stringMatching(/^ad\/\d+-[a-z0-9]+\.png$/),
        expect.any(Buffer),
        "image/png"
      )
    })

    it("should return 500 when the upload fails", async () => {
      vi.mocked(uploadToR2).mockRejectedValue(new Error("R2 down"))

      const response = await POST(requestWith({ file: fakeImage("image/jpeg") }))
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe("上傳廣告圖片失敗")
    })
  })
})
