# Exception Tracking Phase 1+2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fake exception admin with real server/client capture, Postgres storage, Resend alerts, Basic Auth, and full API 5xx coverage.

**Architecture:** Errors flow through `reportException()` → sanitize → fingerprint → `ExceptionLog` upsert → throttled Resend email. `apiError()` wraps existing 5xx catches; `instrumentation.ts` and client instrumentation cover uncaught errors; `proxy.ts` protects `/admin` and `/api/admin/*` and adds `x-request-id`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Prisma 6, Postgres, Resend HTTP API, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-30-exception-tracking-design.md`

## Global Constraints

- Implement spec Phase 1 (foundation) and Phase 2 (API coverage) together.
- Next.js 16 uses `proxy.ts`, not `middleware.ts`; the exported function is `proxy`.
- Only `production` sends email; `warning` never sends email.
- Email contains no message, stack, userId, projectId, or context.
- Same fingerprint alerts at most once per `ALERT_THROTTLE_MINUTES` (default 30).
- Reporting must never throw or change the API response.
- Preserve every existing route's current status code and Chinese error message.
- Do not log expected 400/401/403/404 or the `ads/track` / `fuel-price` fallbacks.
- Demo `/demo/admin/exceptions` must keep using fake data only.
- No new npm dependencies.
- Do not stage or commit unrelated worktree changes.

## Review Focus

- **PII leakage:** email and `ExceptionLog.context` must not contain tokens, cookies, emails, LINE ids, or request bodies; test the sanitizer and email payload.
- **Alert storm:** concurrent occurrences and repeated failures must not send more than one email per throttle window; test the conditional `updateMany` claim.
- **API behavior preserved:** every converted catch must keep its original status/body; run the existing 500 tests plus one `reportException` assertion.
- **Auth bypass:** missing `ADMIN_USER`/`ADMIN_PASSWORD` must fail closed; `/demo` must stay public; `/api/admin/*` must be protected.
- **Client spam/abuse:** `POST /api/client-errors` must cap body size, validate with Zod, and apply per-IP rate limiting.
- **Timezone/layout:** `/admin/exceptions` must not reintroduce the 683px mobile overflow or UTC/Asia-Taipei hydration mismatch.

---

### Task 1: Add the ExceptionLog Prisma model

**Files:**
- Modify: `prisma/schema.prisma`

**Interfaces:**
- Produces: `prisma.exceptionLog` with compound unique `fingerprint_environment`.

- [ ] **Step 1: Add the model after `ActivityLog`**

```prisma
// 例外追蹤紀錄（聚合，同一 fingerprint + environment 只留一列）
model ExceptionLog {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  fingerprint   String
  source        String
  level         String   @default("error")
  name          String
  message       String
  stack         String?
  context       Json?
  route         String?
  method        String?
  status        Int?
  requestId     String?
  userId        String?
  projectId     String?
  environment   String
  occurrences   Int      @default(1)
  firstSeenAt   DateTime @default(now()) @map("first_seen_at")
  lastSeenAt    DateTime @default(now()) @map("last_seen_at")
  lastAlertedAt DateTime? @map("last_alerted_at")
  resolvedAt    DateTime? @map("resolved_at")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  @@unique([fingerprint, environment])
  @@index([lastSeenAt(sort: Desc)])
  @@index([source, lastSeenAt(sort: Desc)])
  @@index([resolvedAt])
  @@map("exception_logs")
}
```

- [ ] **Step 2: Validate and generate**

Run: `npx prisma format && npx prisma validate && npx prisma generate`

Expected: all exit 0; `prisma.exceptionLog` is available.

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma
git commit -m "feat(monitoring): add exception log model"
```

Note: do not run `db push` here. Task 12 applies it to the chosen database.

---

### Task 2: Build fingerprint and sanitization primitives

**Files:**
- Create: `lib/monitoring/types.ts`
- Create: `lib/monitoring/fingerprint.ts`
- Create: `lib/monitoring/sanitize.ts`
- Test: `tests/lib/monitoring/fingerprint.test.ts`
- Test: `tests/lib/monitoring/sanitize.test.ts`

**Interfaces:**
- `ExceptionSource = "server" | "client"`
- `ExceptionLevel = "error" | "warning" | "fatal"`
- `ReportExceptionInput` with `source`, optional `level`, `route`, `method`, `status`, `requestId`, `userId`, `projectId`, `environment`, `context`, `notify`.
- `normalizeMessage(value: string): string`
- `topStackFrame(stack: string | null | undefined): string`
- `createFingerprint(input: { source: string; name: string; message: string; stack?: string | null; route?: string | null }): string`
- `sanitizeException(input: { name: string; message: string; stack?: string | null }): { name: string; message: string; stack: string | null }`
- `sanitizeContext(context: unknown): Record<string, unknown> | null`

- [ ] **Step 1: Write the failing tests**

`tests/lib/monitoring/fingerprint.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import { createFingerprint, normalizeMessage } from "@/lib/monitoring/fingerprint"

describe("fingerprint", () => {
  it("normalizes ids and numbers", () => {
    expect(normalizeMessage("failed 550e8400-e29b-41d4-a716-446655440000 at 1234")).toBe(
      "failed <uuid> at <n>"
    )
  })

  it("groups the same error and separates routes", () => {
    const base = { source: "server", name: "TypeError", message: "read 1234", stack: "at GET (app/api/a/route.ts:1:1)" }
    expect(createFingerprint({ ...base, route: "/api/a" })).toBe(
      createFingerprint({ ...base, route: "/api/a" })
    )
    expect(createFingerprint({ ...base, route: "/api/a" })).not.toBe(
      createFingerprint({ ...base, route: "/api/b" })
    )
  })
})
```

`tests/lib/monitoring/sanitize.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import { sanitizeContext, sanitizeException } from "@/lib/monitoring/sanitize"

describe("sanitize", () => {
  it("removes secrets, emails, LINE ids and query strings", () => {
    const context = sanitizeContext({
      authorization: "Bearer secret",
      cookie: "a=b",
      userAgent: "Demo",
      urlPath: "https://example.com/path?token=1",
      email: "person@example.com",
      lineUserId: "U1234567890abcdef1234567890abcdef",
    })

    expect(context).toEqual({ userAgent: "Demo", urlPath: "/path" })
  })

  it("keeps stack line numbers but redacts secrets", () => {
    const result = sanitizeException({
      name: "Error",
      message: "failed at 1234 for person@example.com",
      stack: "Error\n    at GET (app/api/x/route.ts:42:7) token=abcdefabcdefabcdefabcdefabcdef",
    })

    expect(result.message).toContain("<n>")
    expect(result.message).not.toContain("person@example.com")
    expect(result.stack).toContain(":42:7")
    expect(result.stack).not.toContain("abcdefabcdefabcdefabcdefabcdef")
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/lib/monitoring/fingerprint.test.ts tests/lib/monitoring/sanitize.test.ts`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement `types.ts`**

Export the three types and `ReportExceptionInput`. Keep it server/client safe (types only).

- [ ] **Step 4: Implement `fingerprint.ts`**

Use `node:crypto` `createHash("sha256")`. Normalize UUID, email, LINE id (`U` + 32 hex), long hex, and 4+ digit numbers; collapse whitespace; cap at 500 chars. `topStackFrame` prefers frames containing `/app/`, `/lib/`, or `/components/`, otherwise the first non-empty line. Hash `source|name|normalizedMessage|topFrame|routeTemplate`.

- [ ] **Step 5: Implement `sanitize.ts`**

Allow only these context keys: `routeType`, `renderSource`, `userAgent`, `runtime`, `release`, `tags`, `urlPath`. Drop everything else. Redact email, LINE id, long hex, and tokens. `message` applies numeric normalization; `stack` keeps line numbers. Convert URL values to pathname only. Truncate message to 2000, stack to 8000, context JSON to 8000.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run tests/lib/monitoring/fingerprint.test.ts tests/lib/monitoring/sanitize.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/monitoring/types.ts lib/monitoring/fingerprint.ts lib/monitoring/sanitize.ts tests/lib/monitoring/fingerprint.test.ts tests/lib/monitoring/sanitize.test.ts
git commit -m "feat(monitoring): add fingerprint and sanitizer"
```

---

### Task 3: Add the reporter and Resend email

**Files:**
- Create: `lib/monitoring/email.ts`
- Create: `lib/monitoring/report.ts`
- Test: `tests/lib/monitoring/email.test.ts`
- Test: `tests/lib/monitoring/report.test.ts`

**Interfaces:**
- `ExceptionAlert` with `environment`, `name`, `route`, `method`, `status`, `occurrences`, `firstSeenAt`, `lastSeenAt`, `fingerprint`.
- `formatExceptionAlert(alert, appUrl): { subject: string; text: string }`
- `sendExceptionAlert(alert): Promise<boolean>`
- `getEnvironment(): string`
- `reportException(error: unknown, input: ReportExceptionInput): Promise<void>`

- [ ] **Step 1: Write the failing tests**

`tests/lib/monitoring/email.test.ts`:

```ts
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

  it("sends through Resend with a 5 second timeout", async () => {
    const sent = await sendExceptionAlert(alert)
    expect(sent).toBe(true)
    expect(fetch).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" })
    )
  })
})
```

`tests/lib/monitoring/report.test.ts`:

```ts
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
    await reportException(new Error("boom"), { source: "server", route: "/api/x", method: "GET", status: 500 })

    expect(prisma.exceptionLog.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ occurrences: { increment: 1 } }),
      })
    )
  })

  it("sends one alert when the throttle claim succeeds", async () => {
    await reportException(new Error("boom"), { source: "server", route: "/api/x", method: "GET", status: 500 })

    expect(prisma.exceptionLog.updateMany).toHaveBeenCalled()
    expect(sendExceptionAlert).toHaveBeenCalledTimes(1)
  })

  it("does not alert for warnings or development", async () => {
    await reportException(new Error("warn"), { source: "server", level: "warning", route: "/api/x" })
    vi.stubEnv("VERCEL_ENV", "development")
    await reportException(new Error("dev"), { source: "server", route: "/api/x" })

    expect(sendExceptionAlert).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/lib/monitoring/email.test.ts tests/lib/monitoring/report.test.ts`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement `email.ts`**

`formatExceptionAlert` returns a Chinese subject/body with environment, error name, route, method, status, occurrences, first/last seen, and `https://<app>/admin/exceptions?q=<fingerprint>`. Never include message/stack/user/project. `sendExceptionAlert` reads `RESEND_API_KEY`, `ALERT_EMAIL_TO`, `ALERT_EMAIL_FROM`; returns `false` if missing; posts JSON to `https://api.resend.com/emails` with `AbortSignal.timeout(5000)`; catches and returns `false`.

- [ ] **Step 4: Implement `report.ts`**

Convert unknown errors to `{ name, message, stack }`. Sanitize, create fingerprint, upsert with `where: { fingerprint_environment: { fingerprint, environment } }`, `update: { ..., occurrences: { increment: 1 } }`. Use `Prisma.JsonNull` for null context. Alert only when `environment === "production"`, `level !== "warning"`, and `notify !== false`. Claim the alert with `updateMany` where `lastAlertedAt` is null or older than the cutoff; send only when `count === 1`. Wrap everything in try/catch and never rethrow.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run tests/lib/monitoring/email.test.ts tests/lib/monitoring/report.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add lib/monitoring/email.ts lib/monitoring/report.ts tests/lib/monitoring/email.test.ts tests/lib/monitoring/report.test.ts
git commit -m "feat(monitoring): add reporter and email alerts"
```

---

### Task 3b: Add the shared `apiError()` helper

**Files:**
- Create: `lib/monitoring/api-error.ts`
- Test: `tests/lib/monitoring/api-error.test.ts`

**Interfaces:**
- `ApiErrorOptions` with `message`, `route`, `method`, optional `request`, `status`, `level`, `notify`, `userId`, `projectId`, `context`.
- `apiError(error: unknown, options: ApiErrorOptions): Promise<NextResponse>`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"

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
      request: new Request("http://localhost/api/x", { headers: { "x-request-id": "req-1" } }),
      status: 503,
    })

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: "失敗" })
    expect(reportException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ route: "/api/x", method: "POST", status: 503, requestId: "req-1" })
    )
  })

  it("passes warning/notify flags through", async () => {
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/lib/monitoring/api-error.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement `api-error.ts`**

Call `console.error` once, then `await reportException(error, { source: "server", ... })`, then return `NextResponse.json({ error: options.message }, { status: options.status ?? 500 })`. Read `x-request-id` from `options.request`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/lib/monitoring/api-error.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/monitoring/api-error.ts tests/lib/monitoring/api-error.test.ts
git commit -m "feat(monitoring): add shared api error helper"
```

---

### Task 4: Add Basic Auth and request ids in `proxy.ts`

**Files:**
- Create: `proxy.ts`
- Test: `tests/proxy.test.ts`

**Interfaces:**
- `proxy(request: NextRequest): NextResponse`
- `config.matcher` covers pages/APIs and excludes `_next/static`, `_next/image`, favicon, and image extensions.
- Protected prefixes: `/admin`, `/admin/*`, `/api/admin`, `/api/admin/*`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"
import { proxy } from "@/proxy"

function basic(user: string, password: string) {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`
}

describe("proxy", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_USER", "admin")
    vi.stubEnv("ADMIN_PASSWORD", "secret")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("fails closed when credentials are not configured", () => {
    vi.stubEnv("ADMIN_USER", "")
    vi.stubEnv("ADMIN_PASSWORD", "")

    const response = proxy(new NextRequest("http://localhost:3000/admin"))
    expect(response.status).toBe(401)
  })

  it("rejects a bad password", () => {
    const request = new NextRequest("http://localhost:3000/admin", {
      headers: { authorization: basic("admin", "wrong") },
    })
    expect(proxy(request).status).toBe(401)
  })

  it("allows valid admin credentials and protects the API", () => {
    const request = new NextRequest("http://localhost:3000/api/admin/exceptions", {
      headers: { authorization: basic("admin", "secret") },
    })
    const response = proxy(request)
    expect(response.status).toBe(200)
    expect(response.headers.get("x-request-id")).toBeTruthy()
  })

  it("leaves the demo public", () => {
    const response = proxy(new NextRequest("http://localhost:3000/demo/admin/exceptions"))
    expect(response.status).toBe(200)
    expect(response.headers.get("x-request-id")).toBeTruthy()
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/proxy.test.ts`

Expected: FAIL because `@/proxy` does not exist.

- [ ] **Step 3: Implement `proxy.ts`**

Generate `x-request-id` with `crypto.randomUUID()`, put it into copied request headers via `NextResponse.next({ request: { headers } })`, and set it on the response. Decode Basic Auth with `atob`; compare user/password with a constant-time character loop. If either env var is missing, return 401 with `WWW-Authenticate`. Only apply auth to admin prefixes.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/proxy.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add proxy.ts tests/proxy.test.ts
git commit -m "feat(security): protect admin routes with basic auth"
```

---

### Task 5: Add server/client capture and error boundaries

**Files:**
- Create: `lib/monitoring/client.ts`
- Create: `instrumentation.ts`
- Create: `instrumentation-client.ts`
- Create: `app/error.tsx`
- Create: `app/global-error.tsx`
- Test: `tests/lib/monitoring/client.test.ts`
- Test: `tests/instrumentation.test.ts`
- Test: `tests/app/error-boundaries.test.tsx`

**Interfaces:**
- `reportClientException(error: unknown, options?: { route?: string; requestId?: string; context?: { userAgent?: string; release?: string; urlPath?: string } }): void`
- `onRequestError(err: unknown, request: { path: string; method: string; headers: NodeJS.Dict<string | string[]> }, context: { routePath: string; routeType: string; renderSource?: string }): Promise<void>`
- `installClientErrorReporting(): void`

- [ ] **Step 1: Write the failing tests**

`tests/lib/monitoring/client.test.ts`:

```ts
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
```

`tests/instrumentation.test.ts`:

```ts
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
      expect.objectContaining({ source: "server", route: "/api/x", method: "POST", requestId: "req-1" })
    )
  })
})
```

`tests/app/error-boundaries.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"

vi.mock("@/lib/monitoring/client", () => ({
  reportClientException: vi.fn(),
}))

import ErrorPage from "@/app/error"
import { reportClientException } from "@/lib/monitoring/client"

describe("error boundary", () => {
  it("reports and retries", () => {
    const reset = vi.fn()
    render(<ErrorPage error={new Error("boom")} reset={reset} />)

    expect(reportClientException).toHaveBeenCalledWith(expect.any(Error))
    fireEvent.click(screen.getByRole("button", { name: "重試" }))
    expect(reset).toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/lib/monitoring/client.test.ts tests/instrumentation.test.ts tests/app/error-boundaries.test.tsx`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement `client.ts`**

Skip `AbortError`. Build `{ name, message, stack, route, requestId, context }`; use `window.location.pathname` and `crypto.randomUUID()` when missing; post with `keepalive: true`; catch fetch errors.

- [ ] **Step 4: Implement instrumentation and boundaries**

`instrumentation.ts` must skip when `NEXT_RUNTIME === "edge"`, dynamically import `@/lib/monitoring/report`, and pass route/method/status 500/request id/context. `instrumentation-client.ts` installs `error` and `unhandledrejection` listeners, skips cross-origin script errors and `AbortError`, and dedupes identical errors for 5 seconds. Both error files are client components; `global-error.tsx` includes `<html><body>`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run tests/lib/monitoring/client.test.ts tests/instrumentation.test.ts tests/app/error-boundaries.test.tsx`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add lib/monitoring/client.ts instrumentation.ts instrumentation-client.ts app/error.tsx app/global-error.tsx tests/lib/monitoring/client.test.ts tests/instrumentation.test.ts tests/app/error-boundaries.test.tsx
git commit -m "feat(monitoring): capture server and client errors"
```

---

### Task 6: Add the client-errors API with validation and rate limiting

**Files:**
- Create: `lib/monitoring/rate-limit.ts`
- Create: `app/api/client-errors/route.ts`
- Test: `tests/lib/monitoring/rate-limit.test.ts`
- Test: `tests/api/client-errors.test.ts`

**Interfaces:**
- `isRateLimited(key: string, limit?: number, windowMs?: number, now?: number): boolean`
- `resetRateLimit(): void`
- `POST /api/client-errors` always returns 204 with `Cache-Control: no-store`.

- [ ] **Step 1: Write the failing tests**

`tests/lib/monitoring/rate-limit.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest"
import { isRateLimited, resetRateLimit } from "@/lib/monitoring/rate-limit"

describe("rate limit", () => {
  beforeEach(() => resetRateLimit())

  it("limits after 20 requests in a minute", () => {
    for (let i = 0; i < 20; i++) expect(isRateLimited("ip", 20, 60000, 1000)).toBe(false)
    expect(isRateLimited("ip", 20, 60000, 1000)).toBe(true)
    expect(isRateLimited("ip", 20, 60000, 62000)).toBe(false)
  })
})
```

`tests/api/client-errors.test.ts`:

```ts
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
    for (let i = 0; i < 21; i++) await POST(request({ name: "Error", message: "boom" }))
    expect(reportException).toHaveBeenCalledTimes(20)
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/lib/monitoring/rate-limit.test.ts tests/api/client-errors.test.ts`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement rate limiting**

Use an in-memory `Map<string, number[]>`; drop timestamps older than the window; return false for the first `limit` hits and true after. Export `resetRateLimit()` for tests.

- [ ] **Step 4: Implement the route**

Require `application/json`; reject `content-length > 32768` and `text.length > 32768`; validate with Zod (name ≤200, message ≤2000, stack ≤8000, route ≤500, requestId ≤100, context whitelist). Use `x-forwarded-for` first IP or `x-real-ip`. Rate limit 20/min. Optionally call `getAuthUser` and attach `userId`, catching failures. Call `reportException(payload, { source: "client", route, requestId, userId, context })`. Always return 204.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run tests/lib/monitoring/rate-limit.test.ts tests/api/client-errors.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add lib/monitoring/rate-limit.ts app/api/client-errors/route.ts tests/lib/monitoring/rate-limit.test.ts tests/api/client-errors.test.ts
git commit -m "feat(monitoring): add client error reporting endpoint"
```

---

### Task 7: Add admin exception APIs

**Files:**
- Create: `app/api/admin/exceptions/route.ts`
- Create: `app/api/admin/exceptions/[id]/route.ts`
- Test: `tests/api/admin-exceptions.test.ts`

**Interfaces:**
- `GET /api/admin/exceptions?q&source&status&level&limit&offset` → `{ items, total }`.
- `GET /api/admin/exceptions/[id]` → row or 404.
- `PATCH /api/admin/exceptions/[id]` body `{ resolved: boolean }` → updated row or 404.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/db", () => ({
  prisma: {
    exceptionLog: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}))

import { prisma } from "@/lib/db"
import { GET } from "@/app/api/admin/exceptions/route"
import { GET as GET_ONE, PATCH } from "@/app/api/admin/exceptions/[id]/route"

const row = { id: "log-1", name: "TypeError", resolvedAt: null }

describe("admin exception APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("lists with search, filters and pagination", async () => {
    vi.mocked(prisma.exceptionLog.findMany).mockResolvedValue([row] as never)
    vi.mocked(prisma.exceptionLog.count).mockResolvedValue(1)

    const response = await GET(
      new NextRequest("http://localhost/api/admin/exceptions?q=Type&source=server&status=open&limit=10&offset=5")
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ items: [row], total: 1 })
    expect(prisma.exceptionLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 10, skip: 5 })
    )
  })

  it("returns 404 for a missing row", async () => {
    vi.mocked(prisma.exceptionLog.findUnique).mockResolvedValue(null)
    const response = await GET_ONE(new NextRequest("http://localhost/api/admin/exceptions/missing"), {
      params: Promise.resolve({ id: "missing" }),
    })
    expect(response.status).toBe(404)
  })

  it("marks resolved and unresolved", async () => {
    vi.mocked(prisma.exceptionLog.findUnique).mockResolvedValue(row as never)
    vi.mocked(prisma.exceptionLog.update).mockResolvedValue({ ...row, resolvedAt: new Date() } as never)

    const response = await PATCH(
      new NextRequest("http://localhost/api/admin/exceptions/log-1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resolved: true }),
      }),
      { params: Promise.resolve({ id: "log-1" }) }
    )

    expect(response.status).toBe(200)
    expect(prisma.exceptionLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ resolvedAt: expect.any(Date) }) })
    )
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/api/admin-exceptions.test.ts`

Expected: FAIL because the routes do not exist.

- [ ] **Step 3: Implement list route**

Parse and clamp `limit` to 1..100 (default 50) and `offset` to ≥0. Build `where` for `source`, `level`, `status` (`open` → `resolvedAt: null`, `resolved` → `{ not: null }`), and `q` with case-insensitive `contains` across `name`, `message`, `route`, `fingerprint`. Query `findMany` (`orderBy lastSeenAt desc`) and `count` in parallel.

- [ ] **Step 4: Implement detail and patch routes**

Use `findUnique`; 404 when null. PATCH validates `{ resolved: boolean }`; sets `resolvedAt` to `new Date()` or `null`; returns the updated row.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run tests/api/admin-exceptions.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/api/admin/exceptions/route.ts app/api/admin/exceptions/[id]/route.ts tests/api/admin-exceptions.test.ts
git commit -m "feat(admin): add exception management APIs"
```

---

### Task 8: Add the retention cleanup cron

**Files:**
- Create: `app/api/cron/cleanup-exceptions/route.ts`
- Test: `tests/api/cron-cleanup-exceptions.test.ts`

**Interfaces:**
- `GET /api/cron/cleanup-exceptions` requires `Authorization: Bearer ${CRON_SECRET}`.
- Deletes rows whose `lastSeenAt` is older than `EXCEPTION_RETENTION_DAYS` (default 90).

- [ ] **Step 1: Write the failing test**

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/api/cron-cleanup-exceptions.test.ts`

Expected: FAIL because the route does not exist.

- [ ] **Step 3: Implement the route**

Fail closed when `CRON_SECRET` is missing or the header does not match exactly. Compute the cutoff from `EXCEPTION_RETENTION_DAYS`, call `deleteMany`, and return `{ deleted: result.count }`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/api/cron-cleanup-exceptions.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/api/cron/cleanup-exceptions/route.ts tests/api/cron-cleanup-exceptions.test.ts
git commit -m "feat(monitoring): add exception retention cron"
```

---

### Task 9: Wire the real admin page and navigation

**Files:**
- Create: `app/admin/exceptions/page.tsx`
- Modify: `components/admin/admin-shell.tsx`
- Modify: `tests/components/admin/admin-shell.test.tsx`
- Test: `tests/app/admin-exceptions-page.test.tsx`

**Interfaces:**
- Real admin nav always includes 例外紀錄 → `/admin/exceptions`; demo still points to `/demo/admin/exceptions`.
- Page reads `?q=` inside `<Suspense>`, fetches `GET /api/admin/exceptions?limit=100&offset=0&q=...`, and passes rows to `ExceptionsView`.
- Resolve sends `PATCH /api/admin/exceptions/:id` and updates local state.

- [ ] **Step 1: Write the failing tests**

In `tests/components/admin/admin-shell.test.tsx`, change the real-nav test to expect the exception link:

```ts
expect(screen.getByRole("link", { name: /例外紀錄/ })).toHaveAttribute("href", "/admin/exceptions")
```

Add `tests/app/admin-exceptions-page.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor, fireEvent } from "@testing-library/react"

const row = {
  id: "log-1",
  fingerprint: "fp-1",
  source: "server",
  level: "error",
  name: "TypeError",
  message: "boom",
  stack: "at GET (app/api/x/route.ts:1:1)",
  context: null,
  route: "/api/x",
  method: "GET",
  status: 500,
  requestId: "req-1",
  userId: null,
  projectId: null,
  environment: "production",
  occurrences: 2,
  firstSeenAt: "2026-11-30T01:00:00.000Z",
  lastSeenAt: "2026-11-30T02:00:00.000Z",
  lastAlertedAt: null,
  resolvedAt: null,
}

describe("admin exceptions page", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [row], total: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...row, resolvedAt: new Date().toISOString() }), { status: 200 })))
  })

  it("loads rows and resolves them", async () => {
    const { default: Page } = await import("@/app/admin/exceptions/page")
    render(<Page />)

    await waitFor(() => expect(screen.getByTestId("exception-row-log-1")).toBeInTheDocument())
    fireEvent.click(screen.getByTestId("exception-row-log-1"))
    fireEvent.click(screen.getByRole("button", { name: "標記已處理" }))

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        "/api/admin/exceptions/log-1",
        expect.objectContaining({ method: "PATCH" })
      )
    )
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/components/admin/admin-shell.test.tsx tests/app/admin-exceptions-page.test.tsx`

Expected: FAIL because the page does not exist and the real nav lacks the link.

- [ ] **Step 3: Implement the page**

Export a default `Page` that renders `<Suspense fallback={...}><ExceptionsAdmin /></Suspense>`; the inner client component uses `useSearchParams`, `useState`, `useEffect`, fetches rows, maps dates to ISO strings, renders `ExceptionsView` with `initialQuery`, `loading`, and `onResolve`. Show a retryable error message when the initial fetch fails.

- [ ] **Step 4: Update `AdminShell`**

Always include `{ label: "例外紀錄", href: demo ? "/demo/admin/exceptions" : "/admin/exceptions", icon: Bug }`. Keep the demo-only "回 Demo 目錄" item.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run tests/components/admin/admin-shell.test.tsx tests/app/admin-exceptions-page.test.tsx`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/admin/exceptions/page.tsx components/admin/admin-shell.tsx tests/components/admin/admin-shell.test.tsx tests/app/admin-exceptions-page.test.tsx
git commit -m "feat(admin): wire the exception management page"
```

---

### Task 10: Convert project, expense, and member routes to `apiError()`

**Files (modify):**
- `app/api/projects/[id]/activity-logs/route.ts`
- `app/api/projects/route.ts`
- `app/api/projects/[id]/route.ts`
- `app/api/projects/join/route.ts`
- `app/api/projects/[id]/expenses/route.ts`
- `app/api/projects/[id]/expenses/[expenseId]/route.ts`
- `app/api/projects/[id]/expenses/batch/route.ts`
- `app/api/projects/[id]/members/route.ts`
- `app/api/projects/[id]/members/claim/route.ts`
- `app/api/projects/[id]/memo/route.ts`
- `app/api/projects/[id]/mileage/route.ts`
- `app/api/projects/[id]/settle/route.ts`
- `Test: tests/api/activity-logs.test.ts` (add report assertion)

**Interfaces:**
- Consumes: `apiError(error, options)` from `@/lib/monitoring/api-error`.
- Consumes: `reportException` from `@/lib/monitoring/report` for R2 cleanup warnings.

- [ ] **Step 1: Add a route-level report assertion**

In `tests/api/activity-logs.test.ts`, add:

```ts
vi.mock("@/lib/monitoring/report", () => ({
  reportException: vi.fn().mockResolvedValue(undefined),
}))

import { reportException } from "@/lib/monitoring/report"
```

In the existing 500 test, assert:

```ts
expect(reportException).toHaveBeenCalledWith(
  expect.any(Error),
  expect.objectContaining({
    source: "server",
    route: "/api/projects/[id]/activity-logs",
    method: "GET",
    status: 500,
  })
)
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/api/activity-logs.test.ts`

Expected: FAIL because the route still uses `console.error`.

- [ ] **Step 3: Replace 5xx catches**

For each file, replace the `console.error(...)` + `NextResponse.json({ error: "..." }, { status: 500 })` pair with:

```ts
return apiError(error, {
  message: "原本的中文錯誤訊息",
  route: "/固定的/route/template",
  method: "GET",
  request: req,
})
```

Use the handler's actual method and pass `req`/`request` when in scope. Preserve every existing message. For `projects/[id]/expenses/[expenseId]` and `batch`, replace the R2 cleanup `console.error` with:

```ts
await reportException(error, {
  source: "server",
  level: "warning",
  notify: false,
  route: "/api/projects/[id]/expenses/[expenseId]",
  method: "DELETE",
  context: { operation: "delete-r2-image" },
})
```

Do not convert the exchange-rate fallback `catch {}` blocks.

- [ ] **Step 4: Run the existing route tests**

Run: `npx vitest run tests/api/activity-logs.test.ts tests/api/projects.test.ts tests/api/join-project.test.ts tests/api/expenses.test.ts tests/api/members.test.ts tests/api/project-members.test.ts tests/api/mileage.test.ts`

Expected: PASS; the 500 status/body assertions still pass, and the new report assertion passes.

- [ ] **Step 5: Commit**

```bash
git add app/api/projects tests/api/activity-logs.test.ts
git commit -m "feat(monitoring): report project and expense API errors"
```

---

### Task 11: Convert admin, auth, AI, upload, and misc routes

**Files (modify):**
- `app/api/admin/ads/route.ts`
- `app/api/admin/ads/[id]/route.ts`
- `app/api/admin/stats/route.ts`
- `app/api/ads/route.ts`
- `app/api/auth/liff/route.ts` (outer 500 only)
- `app/api/exchange-rates/route.ts` (502 warning + 500)
- `app/api/expenses/categorize/route.ts`
- `app/api/geocode/route.ts`
- `app/api/image-proxy/route.ts`
- `app/api/receipt/parse/route.ts`
- `app/api/upload/route.ts`
- `app/api/upload/direct/route.ts`
- `app/api/users/profile/route.ts`
- `app/api/voice/parse/route.ts`
- `app/api/voice/transcribe/route.ts`
- `Test: tests/api/admin-stats.test.ts` (add report assertion)

**Interfaces:**
- Consumes: `apiError(error, options)`.

- [ ] **Step 1: Add a report assertion for an admin route**

In `tests/api/admin-stats.test.ts`, mock `@/lib/monitoring/report`, then in the database-error test assert `reportException` was called with `{ route: "/api/admin/stats", method: "GET", status: 500 }`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/api/admin-stats.test.ts`

Expected: FAIL because the route still uses `console.error`.

- [ ] **Step 3: Replace the 5xx catches**

Apply the same `apiError` pattern. For `exchange-rates`, preserve the 502 branch:

```ts
if (error instanceof Error && (error.name === "HistoricalRateError" || error.name === "RateSeriesError")) {
  return apiError(error, { message: error.message, route: "/api/exchange-rates", method: "GET", request: req, status: 502, level: "warning", notify: false })
}
return apiError(error, { message: "取得匯率失敗", route: "/api/exchange-rates", method: "GET", request: req })
```

Leave the `auth/liff` JSON-parse 400 catch, `ads/track`, and `fuel-price` unchanged. For `admin/stats`, pass route/method without a request.

- [ ] **Step 4: Run the affected tests**

Run: `npx vitest run tests/api/admin-ads.test.ts tests/api/admin-stats.test.ts tests/api/ads.test.ts tests/api/auth-liff.test.ts tests/api/exchange-rates.test.ts tests/api/expense-categorize.test.ts tests/api/geocode.test.ts tests/api/receipt-parse.test.ts tests/api/upload.test.ts tests/api/upload-direct.test.ts tests/api/users-profile.test.ts tests/api/voice-parse.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/api/admin app/api/ads/route.ts app/api/auth/liff/route.ts app/api/exchange-rates/route.ts app/api/expenses/categorize/route.ts app/api/geocode/route.ts app/api/image-proxy/route.ts app/api/receipt/parse/route.ts app/api/upload app/api/users/profile/route.ts app/api/voice tests/api/admin-stats.test.ts
git commit -m "feat(monitoring): report remaining API errors"
```

---

### Task 12: Add configuration, a dev-only trigger, and verify end to end

**Files:**
- Modify: `.env.example`
- Modify: `vercel.json`
- Create: `app/api/debug/exception/route.ts`
- Test: `tests/api/debug-exception.test.ts`

**Interfaces:**
- Dev-only `GET /api/debug/exception` throws when `NODE_ENV !== "production"` and `VERCEL_ENV !== "production"`; otherwise returns 404.

- [ ] **Step 1: Write the failing debug-route test**

```ts
import { describe, it, expect, vi, afterEach } from "vitest"

import { GET } from "@/app/api/debug/exception/route"

describe("debug exception route", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("throws in development", async () => {
    vi.stubEnv("NODE_ENV", "development")
    await expect(GET()).rejects.toThrow("Synthetic exception")
  })

  it("returns 404 in production", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const response = await GET()
    expect(response.status).toBe(404)
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/api/debug-exception.test.ts`

Expected: FAIL because the route does not exist.

- [ ] **Step 3: Implement the debug route**

Return `NextResponse.json({ error: "Not found" }, { status: 404 })` when either env is production; otherwise `throw new Error("Synthetic exception from /api/debug/exception")`.

- [ ] **Step 4: Add env vars**

Add to `.env.example`:

```bash
ADMIN_USER="admin"
ADMIN_PASSWORD="change-me"
RESEND_API_KEY="re_..."
ALERT_EMAIL_TO="you@example.com"
ALERT_EMAIL_FROM="Wander Wallet <alerts@your-domain>"
ALERT_THROTTLE_MINUTES="30"
EXCEPTION_RETENTION_DAYS="90"
CRON_SECRET="change-me"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

- [ ] **Step 5: Add the Vercel cron**

```json
{
  "crons": [
    { "path": "/api/cron/cleanup-exceptions", "schedule": "0 3 * * *" }
  ]
}
```

Keep the existing `regions` and `functions` entries.

- [ ] **Step 6: Run the debug test**

Run: `npx vitest run tests/api/debug-exception.test.ts`

Expected: PASS.

- [ ] **Step 7: Apply the schema and run manual verification**

Run: `npx prisma db push` (or `npm run db:push:dev` for the dev database).

Set local `ADMIN_USER` / `ADMIN_PASSWORD` in `.env`, then `npm run dev`.

1. `GET /admin` prompts for Basic Auth; wrong credentials return 401, correct return 200.
2. `GET /api/debug/exception` creates an `exception_logs` row.
3. Repeat it; the same row's `occurrences` increments.
4. Set `VERCEL_ENV=production` plus Resend env; the first occurrence sends one email, the second within 30 minutes does not.
5. `/admin/exceptions` lists the row; search, detail, and resolve work.
6. A 401/404 response does not create a row.
7. `curl -H "Authorization: Bearer $CRON_SECRET" /api/cron/cleanup-exceptions` returns `{ deleted }`.

- [ ] **Step 8: Run the full verification suite**

Run: `npx vitest run`

Run: `npm run lint`

Run: `npx tsc --noEmit`

Expected: tests and lint pass; TypeScript has no new errors. `npm run build` may still fail on the pre-existing Turbopack Google-font resolution error; record it rather than fixing it in this plan.

- [ ] **Step 9: Commit**

```bash
git add .env.example vercel.json app/api/debug/exception/route.ts tests/api/debug-exception.test.ts
git commit -m "chore(monitoring): add exception configuration and trigger"
```

---

## Self-Review Notes

- Spec coverage: schema, fingerprint, sanitize, reporter, email, proxy auth, instrumentation, client reporting, admin APIs, UI, cron, 27 route integrations, env, and manual verification are all mapped.
- The only intentional skip is `npm run build` because the repo has a pre-existing Turbopack font error; tests/lint/tsc remain the gate.
- `proxy.ts` supersedes the spec's earlier `middleware.ts` wording; the spec has been updated.
