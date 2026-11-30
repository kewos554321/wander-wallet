import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getAuthUser } from "@/lib/auth"
import { reportException } from "@/lib/monitoring/report"
import { isRateLimited } from "@/lib/monitoring/rate-limit"

const MAX_BODY_BYTES = 32 * 1024

const clientErrorSchema = z
  .object({
    name: z.string().min(1).max(200),
    message: z.string().min(1).max(2000),
    stack: z.string().max(8000).optional(),
    route: z.string().max(500).optional(),
    requestId: z.string().max(100).optional(),
    context: z
      .object({
        userAgent: z.string().max(500).optional(),
        release: z.string().max(100).optional(),
        urlPath: z.string().max(500).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

function noContent(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  })
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown"
  return request.headers.get("x-real-ip") || "unknown"
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const contentType = request.headers.get("content-type")
    if (!contentType?.includes("application/json")) return noContent()

    const contentLength = Number(request.headers.get("content-length") ?? 0)
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return noContent()
    }

    const text = await request.text()
    if (text.length > MAX_BODY_BYTES) return noContent()

    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return noContent()
    }

    const parsed = clientErrorSchema.safeParse(body)
    if (!parsed.success) return noContent()

    if (isRateLimited(clientIp(request))) return noContent()

    const payload = parsed.data
    let userId: string | null = null
    if (request.headers.get("authorization")?.startsWith("Bearer ")) {
      try {
        const user = await getAuthUser(request)
        userId = user?.id ?? null
      } catch {
        userId = null
      }
    }

    await reportException(
      {
        name: payload.name,
        message: payload.message,
        stack: payload.stack ?? null,
      },
      {
        source: "client",
        route: payload.route ?? null,
        requestId: payload.requestId ?? request.headers.get("x-request-id"),
        userId,
        context: {
          ...payload.context,
          urlPath: payload.context?.urlPath ?? payload.route,
        },
      }
    )

    return noContent()
  } catch (error) {
    console.error("[monitoring] client error endpoint failed:", error)
    return noContent()
  }
}
