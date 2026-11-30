import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/monitoring/report", () => ({
  reportException: vi.fn().mockResolvedValue(undefined),
}))
vi.mock("@/lib/auth", () => ({
  getAuthUser: vi.fn().mockResolvedValue(null),
}))

import { POST } from "@/app/api/client-errors/route"
import { reportException } from "@/lib/monitoring/report"
import { resetRateLimit } from "@/lib/monitoring/rate-limit"

function request(body: unknown, ip = "1.1.1.1") {
  return new NextRequest("http://localhost/api/client-errors", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  })
}

describe("POST /api/client-errors", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetRateLimit()
  })

  it("reports a valid client error", async () => {
    const response = await POST(request({ name: "TypeError", message: "boom", route: "/demo" }))

    expect(response.status).toBe(204)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(reportException).toHaveBeenCalledWith(
      expect.objectContaining({ name: "TypeError", message: "boom" }),
      expect.objectContaining({ source: "client", route: "/demo" })
    )
  })

  it("returns 204 without reporting invalid or oversized bodies", async () => {
    expect((await POST(request({ name: "" }))).status).toBe(204)
    expect((await POST(request({ name: "x".repeat(40000) }))).status).toBe(204)
    expect(reportException).not.toHaveBeenCalled()
  })

  it("rate limits after 20 reports from one IP", async () => {
    for (let i = 0; i < 21; i++) {
      await POST(request({ name: "Error", message: "boom" }))
    }

    expect(reportException).toHaveBeenCalledTimes(20)
  })
})
