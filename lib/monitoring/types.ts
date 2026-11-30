export type ExceptionSource = "server" | "client"

export type ExceptionLevel = "error" | "warning" | "fatal"

export interface ReportExceptionInput {
  source: ExceptionSource
  level?: ExceptionLevel
  route?: string | null
  method?: string | null
  status?: number | null
  requestId?: string | null
  userId?: string | null
  projectId?: string | null
  environment?: string
  context?: Record<string, unknown> | null
  notify?: boolean
}
