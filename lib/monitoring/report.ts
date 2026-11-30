import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { sendExceptionAlert } from "@/lib/monitoring/email"
import { createFingerprint } from "@/lib/monitoring/fingerprint"
import {
  sanitizeContext,
  sanitizeException,
  sanitizeRoute,
} from "@/lib/monitoring/sanitize"
import type { ReportExceptionInput } from "@/lib/monitoring/types"

function toErrorParts(error: unknown): { name: string; message: string; stack: string | null } {
  if (error instanceof Error) {
    return {
      name: error.name || "Error",
      message: error.message || "Unknown error",
      stack: error.stack ?? null,
    }
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const candidate = error as { name?: unknown; message?: unknown; stack?: unknown }
    return {
      name:
        typeof candidate.name === "string" && candidate.name
          ? candidate.name
          : "Error",
      message:
        typeof candidate.message === "string"
          ? candidate.message
          : String(candidate.message ?? "Unknown error"),
      stack: typeof candidate.stack === "string" ? candidate.stack : null,
    }
  }

  if (typeof error === "string") {
    return { name: "Error", message: error, stack: null }
  }

  try {
    return { name: "Error", message: JSON.stringify(error), stack: null }
  } catch {
    return { name: "Error", message: String(error), stack: null }
  }
}

export function getEnvironment(): string {
  return process.env.VERCEL_ENV || process.env.NODE_ENV || "development"
}

export async function reportException(
  error: unknown,
  input: ReportExceptionInput
): Promise<void> {
  try {
    const environment = input.environment ?? getEnvironment()
    if (process.env.NODE_ENV === "test" && environment === "test") return

    const parts = toErrorParts(error)
    const sanitized = sanitizeException(parts)
    const route = sanitizeRoute(input.route)
    const fingerprint = createFingerprint({
      source: input.source,
      name: sanitized.name,
      message: sanitized.message,
      stack: sanitized.stack,
      route,
    })
    const context = sanitizeContext(input.context)
    const contextValue =
      context === null ? Prisma.JsonNull : (context as Prisma.InputJsonValue)
    const now = new Date()

    const log = await prisma.exceptionLog.upsert({
      where: {
        fingerprint_environment: { fingerprint, environment },
      },
      create: {
        fingerprint,
        source: input.source,
        level: input.level ?? "error",
        name: sanitized.name,
        message: sanitized.message,
        stack: sanitized.stack,
        context: contextValue,
        route,
        method: input.method ?? null,
        status: input.status ?? null,
        requestId: input.requestId ?? null,
        userId: input.userId ?? null,
        projectId: input.projectId ?? null,
        environment,
        occurrences: 1,
        firstSeenAt: now,
        lastSeenAt: now,
      },
      update: {
        source: input.source,
        level: input.level ?? "error",
        name: sanitized.name,
        message: sanitized.message,
        stack: sanitized.stack,
        context: contextValue,
        route,
        method: input.method ?? null,
        status: input.status ?? null,
        requestId: input.requestId ?? null,
        userId: input.userId ?? null,
        projectId: input.projectId ?? null,
        lastSeenAt: now,
        occurrences: { increment: 1 },
      },
    })

    const level = input.level ?? "error"
    const shouldNotify =
      input.notify !== false && level !== "warning" && environment === "production"
    if (!shouldNotify) return

    const rawThrottle = process.env.ALERT_THROTTLE_MINUTES?.trim()
    const configuredThrottle = rawThrottle ? Number(rawThrottle) : Number.NaN
    const throttleMinutes =
      Number.isFinite(configuredThrottle) && configuredThrottle > 0
        ? configuredThrottle
        : 30
    const cutoff = new Date(now.getTime() - throttleMinutes * 60_000)

    const claimed = await prisma.exceptionLog.updateMany({
      where: {
        id: log.id,
        OR: [{ lastAlertedAt: null }, { lastAlertedAt: { lt: cutoff } }],
      },
      data: { lastAlertedAt: now },
    })

    if (claimed.count !== 1) return

    await sendExceptionAlert({
      environment,
      name: log.name,
      route: log.route,
      method: log.method,
      status: log.status,
      occurrences: log.occurrences,
      firstSeenAt: log.firstSeenAt,
      lastSeenAt: log.lastSeenAt,
      fingerprint: log.fingerprint,
    })
  } catch (reportError) {
    console.error("[monitoring] failed to report exception:", reportError)
  }
}
