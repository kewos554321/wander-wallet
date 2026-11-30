import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

vi.mock("@/lib/monitoring/email", () => ({
  sendExceptionAlertDetailed: vi.fn(),
}))

import { sendExceptionAlertDetailed } from "@/lib/monitoring/email"
import { POST } from "@/app/api/admin/exceptions/test-alert/route"

describe("admin test alert API", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("ALERT_EMAIL_TO", "me@example.com")
    vi.stubEnv("VERCEL_ENV", "production")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("returns the target address when Resend accepts the alert", async () => {
    vi.mocked(sendExceptionAlertDetailed).mockResolvedValue({
      ok: true,
      skipped: false,
      status: 200,
      error: null,
    })

    const response = await POST()

    expect(response.status).toBe(200)
    expect(sendExceptionAlertDetailed).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "test" })
    )
    expect(await response.json()).toMatchObject({
      ok: true,
      to: "me@example.com",
      environment: "production",
    })
  })

  it("surfaces a Resend rejection with 502", async () => {
    vi.mocked(sendExceptionAlertDetailed).mockResolvedValue({
      ok: false,
      skipped: false,
      status: 403,
      error: "The domain is not verified",
    })

    const response = await POST()

    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({
      ok: false,
      error: "The domain is not verified",
      skipped: false,
    })
  })

  it("returns 500 when Resend configuration is missing", async () => {
    vi.mocked(sendExceptionAlertDetailed).mockResolvedValue({
      ok: false,
      skipped: true,
      status: null,
      error: "缺少 Resend 設定",
    })

    const response = await POST()

    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({ ok: false, skipped: true })
  })
})
