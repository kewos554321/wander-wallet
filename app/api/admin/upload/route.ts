import { NextRequest, NextResponse } from "next/server"
import { apiError } from "@/lib/monitoring/api-error"
import { uploadToR2, getPublicUrl } from "@/lib/r2"

/**
 * 管理員專用：上傳廣告圖片到 R2（透過後端）
 * 此路由位於 /api/admin/* 之下，由 proxy.ts 的 Basic auth 保護。
 */
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return NextResponse.json({ error: "請選擇檔案" }, { status: 400 })
    }

    const contentType = file.type
    if (!contentType || !contentType.startsWith("image/")) {
      return NextResponse.json({ error: "僅支援圖片格式" }, { status: 400 })
    }

    // 根據 content-type 決定副檔名
    const extMap: Record<string, string> = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
      "image/gif": ".gif",
    }
    const ext = extMap[contentType] || ".jpg"

    // 廣告圖片不需要 projectId，統一放在 ad/ 目錄下
    const timestamp = Date.now()
    const random = Math.random().toString(36).substring(2, 8)
    const key = `ad/${timestamp}-${random}${ext}`

    const buffer = Buffer.from(await file.arrayBuffer())
    await uploadToR2(key, buffer, contentType)

    return NextResponse.json({
      url: getPublicUrl(key),
      key,
    })
  } catch (error) {
    return apiError(error, {
      message: "上傳廣告圖片失敗",
      route: "/api/admin/upload",
      method: "POST",
      request: req,
    })
  }
}
