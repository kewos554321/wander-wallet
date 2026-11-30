export type ExceptionSource = "server" | "client"

export type ExceptionLevel = "error" | "warning" | "fatal"

export interface ExceptionItem {
  id: string
  fingerprint: string
  source: ExceptionSource
  level: ExceptionLevel
  name: string
  message: string
  stack: string | null
  context: Record<string, unknown> | null
  route: string | null
  method: string | null
  status: number | null
  requestId: string | null
  userId: string | null
  projectId: string | null
  environment: string
  occurrences: number
  firstSeenAt: string
  lastSeenAt: string
  lastAlertedAt: string | null
  resolvedAt: string | null
}
