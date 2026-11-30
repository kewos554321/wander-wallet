import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { uploadAdImage } from "@/lib/ads/upload-image"

describe("uploadAdImage", () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    global.fetch = vi.fn()
  })

  afterEach(() => {
    global.fetch = originalFetch
    vi.clearAllMocks()
  })

  it("posts the image to the admin upload endpoint as multipart form data", async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ url: "https://cdn.example.com/ad/1-a.jpg", key: "ad/1-a.jpg" }),
    } as Response)

    const file = new Blob(["image-bytes"], { type: "image/jpeg" })
    const result = await uploadAdImage(file, "cropped-image.jpg")

    expect(result).toEqual({
      url: "https://cdn.example.com/ad/1-a.jpg",
      key: "ad/1-a.jpg",
    })

    const [url, init] = vi.mocked(global.fetch).mock.calls[0]
    expect(url).toBe("/api/admin/upload")
    expect(init?.method).toBe("POST")
    expect(init?.body).toBeInstanceOf(FormData)

    const sent = (init?.body as FormData).get("file") as File
    expect(sent.name).toBe("cropped-image.jpg")
    expect(sent.type).toBe("image/jpeg")
  })

  it("throws when the upload endpoint responds with an error", async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: false,
      json: async () => ({ error: "僅支援圖片格式" }),
    } as Response)

    const file = new Blob(["image-bytes"], { type: "image/jpeg" })

    await expect(uploadAdImage(file)).rejects.toThrow("圖片上傳失敗")
  })
})
