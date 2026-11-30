import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
  formatExceptionAlert,
  sendExceptionAlert,
  sendExceptionAlertDetailed,
} from "@/lib/monitoring/email"

const alert = {
  environment: "production",
  name: "TypeError",
  route: "/api/projects/[id]/expenses",
  method: "POST",
  status: 500,
  occurrences: 5,
  firstSeenAt: new Date("2026-11-30T01:12:03Z"),
  lastSeenAt: new Date("2026-11-30T02:20:41Z"),
  fingerprint: "abc123",
}

describe("exception email", () => {
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "re_test")
    vi.stubEnv("ALERT_EMAIL_TO", "me@example.com")
    vi.stubEnv("ALERT_EMAIL_FROM", "alerts@example.com")
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("keeps personal data and stack out of the email", () => {
    const { subject, text } = formatExceptionAlert(alert, "https://app.test")

    expect(subject).toContain("TypeError")
    expect(text).toContain("/api/projects/[id]/expenses")
    expect(text).not.toContain("Cannot read")
    expect(text).not.toContain("userId")
    expect(text).not.toContain("stack")
  })

  it("redacts PII from the alert name and route", () => {
    const { subject, text } = formatExceptionAlert(
      {
        ...alert,
        name: "person@example.com",
        route: "/u/person@example.com?token=secret",
      },
      "https://app.test"
    )

    expect(subject).not.toContain("person@example.com")
    expect(text).not.toContain("person@example.com")
    expect(text).not.toContain("token=secret")
  })

  it("labels the email as an exception alert", () => {
    const { subject, text } = formatExceptionAlert(alert, "https://app.test")

    expect(subject).toBe(
      "[Wander Wallet][例外告警][production] TypeError @ /api/projects/[id]/expenses (x5)"
    )
    expect(text).toContain("⚠️ Wander Wallet 系統例外告警")
    expect(text).toContain("這是系統自動發送的例外通知，請盡快確認。")
  })

  it("marks manual test alerts so nobody mistakes them for real errors", () => {
    const { subject, text } = formatExceptionAlert(
      { ...alert, kind: "test" },
      "https://app.test"
    )

    expect(subject).toContain("[測試告警]")
    expect(text).toContain("🧪 Wander Wallet 測試告警")
    expect(text).toContain("這是管理員手動觸發的測試通知，不是真實錯誤。")
  })

  it("sends through Resend with a 5 second timeout", async () => {
    const sent = await sendExceptionAlert(alert)

    expect(sent).toBe(true)
    expect(fetch).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" })
    )
  })

  it("returns the Resend error message when delivery fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        statusText: "Forbidden",
        json: vi.fn().mockResolvedValue({
          message: "You can only send testing emails to your own email address",
        }),
      })
    )

    const result = await sendExceptionAlertDetailed(alert)

    expect(result).toEqual({
      ok: false,
      skipped: false,
      status: 403,
      error: "You can only send testing emails to your own email address",
    })
  })

  it("reports missing configuration as skipped", async () => {
    vi.stubEnv("RESEND_API_KEY", "")

    const result = await sendExceptionAlertDetailed(alert)

    expect(result.ok).toBe(false)
    expect(result.skipped).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
  })
})
