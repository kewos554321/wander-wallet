export interface AdImageUploadResult {
  url: string
  key: string
}

/**
 * 上傳廣告圖片到管理員上傳 API。
 * 廣告圖片不屬於任何旅程，因此不經過需要 projectId 的 /api/upload。
 */
export async function uploadAdImage(
  file: Blob,
  filename = "ad-image.jpg"
): Promise<AdImageUploadResult> {
  const formData = new FormData()
  formData.append("file", file, filename)

  const res = await fetch("/api/admin/upload", {
    method: "POST",
    body: formData,
  })

  if (!res.ok) {
    throw new Error("圖片上傳失敗")
  }

  return (await res.json()) as AdImageUploadResult
}
