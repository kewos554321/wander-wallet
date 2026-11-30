import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { reportClientException } from "@/lib/monitoring/client"

describe("reportClientException", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("posts a minimal payload", () => {
    reportClientException(new TypeError("boom"), { route: "/demo" })

    expect(fetch).toHaveBeenCalledWith(
      "/api/client-errors",
      expect.objectContaining({ method: "POST", keepalive: true })
    )
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string)
    expect(body.name).toBe("TypeError")
    expect(body.message).toBe("boom")
    expect(body.route).toBe("/demo")
    expect(body.requestId).toBeTruthy()
  })

  it("ignores AbortError", () => {
    const error = new Error("aborted")
    error.name = "AbortError"

    reportClientException(error)

    expect(fetch).not.toHaveBeenCalled()
  })
})
