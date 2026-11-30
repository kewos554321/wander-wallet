import { NextResponse } from "next/server"
import { reportException } from "@/lib/monitoring/report"
import type { ExceptionLevel } from "@/lib/monitoring/types"

export interface ApiErrorOptions {
  message: string
  route: string
  method: string
  request?: Request
  status?: number
  level?: ExceptionLevel
  notify?: boolean
  userId?: string | null
  projectId?: string | null
  context?: Record<string, unknown> | null
  body?: Record<string, unknown>
}

export async function apiError(
  error: unknown,
  options: ApiErrorOptions
): Promise<NextResponse> {
  const status = options.status ?? 500

  console.error(`[api] ${options.method} ${options.route}:`, error)

  await reportException(error, {
    source: "server",
    level: options.level ?? "error",
    route: options.route,
    method: options.method,
    status,
    requestId: options.request?.headers?.get?.("x-request-id") ?? null,
    userId: options.userId ?? null,
    projectId: options.projectId ?? null,
    context: options.context ?? null,
    notify: options.notify,
  })

  return NextResponse.json(
    { ...options.body, error: options.message },
    { status }
  )
}
