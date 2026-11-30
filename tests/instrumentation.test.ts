import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/lib/monitoring/report", () => ({
  reportException: vi.fn().mockResolvedValue(undefined),
}))

import { onRequestError } from "@/instrumentation"
import { reportException } from "@/lib/monitoring/report"

describe("onRequestError", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("reports unhandled server errors with request context", async () => {
    await onRequestError(
      new Error("boom"),
      { path: "/api/x", method: "POST", headers: { "x-request-id": "req-1" } },
      { routePath: "/api/x", routeType: "route" }
    )

    expect(reportException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        source: "server",
        route: "/api/x",
        method: "POST",
        requestId: "req-1",
      })
    )
  })
})
