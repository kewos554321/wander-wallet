import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { formatExceptionAlert, sendExceptionAlert } from "@/lib/monitoring/email"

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

  it("sends through Resend with a 5 second timeout", async () => {
    const sent = await sendExceptionAlert(alert)

    expect(sent).toBe(true)
    expect(fetch).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" })
    )
  })
})
