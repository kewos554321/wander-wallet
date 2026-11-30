import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

vi.mock("@/lib/db", () => ({
  prisma: {
    exceptionLog: {
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}))

vi.mock("@/lib/monitoring/email", () => ({
  sendExceptionAlert: vi.fn().mockResolvedValue(true),
}))

import { prisma } from "@/lib/db"
import { sendExceptionAlert } from "@/lib/monitoring/email"
import { reportException } from "@/lib/monitoring/report"

const stored = {
  id: "log-1",
  fingerprint: "fp-1",
  source: "server",
  level: "error",
  name: "TypeError",
  message: "boom",
  stack: null,
  context: null,
  route: "/api/x",
  method: "GET",
  status: 500,
  requestId: "req-1",
  userId: null,
  projectId: null,
  environment: "production",
  occurrences: 5,
  firstSeenAt: new Date("2026-11-30T01:00:00Z"),
  lastSeenAt: new Date("2026-11-30T02:00:00Z"),
  lastAlertedAt: null,
  resolvedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe("reportException", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("ALERT_THROTTLE_MINUTES", "30")
    vi.mocked(prisma.exceptionLog.upsert).mockResolvedValue(stored as never)
    vi.mocked(prisma.exceptionLog.updateMany).mockResolvedValue({ count: 1 } as never)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("increments occurrences through upsert", async () => {
    await reportException(new Error("boom"), {
      source: "server",
      route: "/api/x",
      method: "GET",
      status: 500,
    })

    expect(prisma.exceptionLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ occurrences: { increment: 1 } }),
      })
    )
  })

  it("sends one alert when the throttle claim succeeds", async () => {
    await reportException(new Error("boom"), {
      source: "server",
      route: "/api/x",
      method: "GET",
      status: 500,
    })

    expect(prisma.exceptionLog.updateMany).toHaveBeenCalled()
    expect(sendExceptionAlert).toHaveBeenCalledTimes(1)
  })

  it("accepts serialized client error objects", async () => {
    await reportException(
      { name: "TypeError", message: "boom", stack: "at client.ts:1:1" },
      { source: "client", route: "/demo" }
    )

    expect(prisma.exceptionLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          name: "TypeError",
          message: "boom",
        }),
      })
    )
  })

  it("does not send when another instance already claimed the alert", async () => {
    vi.mocked(prisma.exceptionLog.updateMany).mockResolvedValue({ count: 0 } as never)

    await reportException(new Error("boom"), {
      source: "server",
      route: "/api/x",
      method: "GET",
      status: 500,
    })

    expect(sendExceptionAlert).not.toHaveBeenCalled()
    expect(prisma.exceptionLog.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { lastAlertedAt: { lt: expect.any(Date) } },
          ]),
        }),
      })
    )
  })

  it("treats an empty throttle as the default 30 minutes", async () => {
    vi.stubEnv("ALERT_THROTTLE_MINUTES", "")

    await reportException(new Error("boom"), {
      source: "server",
      route: "/api/x",
      method: "GET",
      status: 500,
    })

    const where = vi.mocked(prisma.exceptionLog.updateMany).mock.calls[0][0]
      .where as {
      OR?: Array<{ lastAlertedAt?: { lt?: Date } }>
    }
    const cutoff = where.OR?.find((entry) => entry.lastAlertedAt?.lt)?.lastAlertedAt?.lt

    expect(cutoff?.getTime()).toBeLessThanOrEqual(Date.now() - 29 * 60_000)
  })

  it("redacts client-supplied PII before storing it", async () => {
    vi.stubEnv("VERCEL_ENV", "production")

    await reportException(
      { name: "person@example.com", message: "boom", stack: null },
      {
        source: "client",
        route: "/u/person@example.com?token=secret",
        context: { urlPath: "/u/person@example.com?token=secret" },
      }
    )

    expect(prisma.exceptionLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          name: expect.not.stringContaining("person@example.com"),
          route: "/u/<email>",
          context: expect.objectContaining({ urlPath: "/u/<email>" }),
        }),
      })
    )
  })

  it("does not write while running tests", async () => {
    vi.stubEnv("VERCEL_ENV", "")

    await reportException(new Error("test"), { source: "server" })

    expect(prisma.exceptionLog.upsert).not.toHaveBeenCalled()
  })

  it("does not alert for warnings or development", async () => {
    await reportException(new Error("warn"), {
      source: "server",
      level: "warning",
      route: "/api/x",
    })
    vi.stubEnv("VERCEL_ENV", "development")
    await reportException(new Error("dev"), { source: "server", route: "/api/x" })

    expect(sendExceptionAlert).not.toHaveBeenCalled()
  })
})
