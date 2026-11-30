import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/monitoring/report", () => ({
  reportException: vi.fn().mockResolvedValue(undefined),
}))

import { apiError } from "@/lib/monitoring/api-error"
import { reportException } from "@/lib/monitoring/report"

describe("apiError", () => {
  beforeEach(() => vi.clearAllMocks())

  it("reports and preserves the response", async () => {
    const response = await apiError(new Error("boom"), {
      message: "失敗",
      route: "/api/x",
      method: "POST",
      request: new NextRequest("http://localhost/api/x", {
        headers: { "x-request-id": "req-1" },
      }),
      status: 503,
    })

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: "失敗" })
    expect(reportException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        route: "/api/x",
        method: "POST",
        status: 503,
        requestId: "req-1",
      })
    )
  })

  it("merges extra response body fields", async () => {
    const response = await apiError(new Error("boom"), {
      message: "失敗",
      route: "/api/x",
      method: "GET",
      body: { details: "detail", code: "P2022" },
    })

    expect(await response.json()).toEqual({
      error: "失敗",
      details: "detail",
      code: "P2022",
    })
  })

  it("tolerates request-like objects without headers", async () => {
    const response = await apiError(new Error("boom"), {
      message: "失敗",
      route: "/api/x",
      method: "POST",
      request: {} as Request,
    })

    expect(response.status).toBe(500)
  })

  it("passes warning and notify flags through", async () => {
    await apiError(new Error("warn"), {
      message: "警告",
      route: "/api/x",
      method: "GET",
      status: 502,
      level: "warning",
      notify: false,
    })

    expect(reportException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ level: "warning", notify: false })
    )
  })
})
