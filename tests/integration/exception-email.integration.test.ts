import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * End-to-end check of "server exception -> reportException -> Resend email"
 * WITHOUT writing anything to the database.
 *
 * Prisma is mocked, so `exceptionLog.upsert` / `updateMany` never hit Postgres.
 * Everything else (sanitising, fingerprinting, alert formatting, the real
 * Resend HTTP call) runs for real.
 *
 * Opt-in only (excluded from the default suite, and inert unless the email
 * flag is explicitly enabled so `npm run test:integration` never sends mail):
 *   RUN_INTEGRATION=1 RUN_EMAIL_INTEGRATION=1 npx vitest run tests/integration/exception-email.integration.test.ts
 *
 * Note: Resend only allows the shared test sender `onboarding@resend.dev`
 * until you verify your own domain in the Resend dashboard.
 */
vi.mock("@/lib/db", () => {
  const stored = {
    id: "00000000-0000-0000-0000-0000000000aa",
    fingerprint: "e2e-exception-email",
    source: "server",
    level: "error",
    name: "SyntheticAlertError",
    message: "Synthetic exception from e2e email test",
    stack: null,
    context: null,
    route: "/api/debug/exception",
    method: "GET",
    status: 500,
    requestId: null,
    userId: null,
    projectId: null,
    environment: "production",
    occurrences: 1,
    firstSeenAt: new Date(),
    lastSeenAt: new Date(),
    lastAlertedAt: null,
    resolvedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  return {
    prisma: {
      exceptionLog: {
        upsert: vi.fn(async () => stored),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    },
  }
})

import { onRequestError } from "@/instrumentation"

interface SentEmail {
  url: string
  body: { from: string; to: string[]; subject: string; text: string }
  response: Response
}

const emailIntegrationEnabled = process.env.RUN_EMAIL_INTEGRATION === "1"

describe.skipIf(!emailIntegrationEnabled)(
  "server exception -> Resend email (no database writes)",
  () => {
    const originalFetch = globalThis.fetch
    let sent: SentEmail[]

    beforeEach(() => {
      sent = []
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await originalFetch(input, init)
        let body: SentEmail["body"] | undefined
        try {
          body = JSON.parse(String(init?.body))
        } catch {
          body = undefined
        }
        if (body) sent.push({ url: String(input), body, response: response.clone() })
        return response
      }) as typeof fetch
    })

    afterEach(() => {
      globalThis.fetch = originalFetch
      vi.unstubAllEnvs()
    })

    it("sends a real alert email and never touches the database", async () => {
      vi.stubEnv("VERCEL_ENV", "production")
      vi.stubEnv("ALERT_THROTTLE_MINUTES", "30")

      const error = new Error("Synthetic exception from e2e email test")
      error.name = "SyntheticAlertError"

      await onRequestError(
        error,
        { path: "/api/debug/exception", method: "GET", headers: {} },
        { routePath: "/api/debug/exception", routeType: "route" }
      )

      expect(sent).toHaveLength(1)
      const email = sent[0]
      expect(email.url).toBe("https://api.resend.com/emails")

      const payload = await email.response.json()
      expect(
        email.response.ok,
        `Resend rejected the email: ${JSON.stringify(payload)}`
      ).toBe(true)

      console.log(
        `[e2e] Resend accepted ${email.body.from} -> ${email.body.to.join(", ")}: ${email.body.subject}`
      )
    })
  }
)
