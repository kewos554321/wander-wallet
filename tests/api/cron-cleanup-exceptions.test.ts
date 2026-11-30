import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/db", () => ({
  prisma: { exceptionLog: { deleteMany: vi.fn() } },
}))

import { prisma } from "@/lib/db"
import { GET } from "@/app/api/cron/cleanup-exceptions/route"

describe("cleanup exceptions cron", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "cron-secret")
    vi.stubEnv("EXCEPTION_RETENTION_DAYS", "90")
    vi.mocked(prisma.exceptionLog.deleteMany).mockResolvedValue({ count: 3 } as never)
  })

  afterEach(() => vi.unstubAllEnvs())

  it("rejects a missing secret", async () => {
    const response = await GET(new NextRequest("http://localhost/api/cron/cleanup-exceptions"))
    expect(response.status).toBe(401)
  })

  it("deletes old rows and returns the count", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/cron/cleanup-exceptions", {
        headers: { authorization: "Bearer cron-secret" },
      })
    )

    expect(await response.json()).toEqual({ deleted: 3 })
    expect(prisma.exceptionLog.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { lastSeenAt: { lt: expect.any(Date) } } })
    )
  })
})
