import { describe, it, expect } from "vitest"
import { sanitizeContext, sanitizeException, sanitizeRoute } from "@/lib/monitoring/sanitize"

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

  it("redacts PII from names, routes and context values", () => {
    const exception = sanitizeException({
      name: "person@example.com",
      message: "boom",
      stack: null,
    })
    const context = sanitizeContext({
      urlPath: "/u/person@example.com?token=secret",
      userAgent: "account 12345678",
      tags: { phone: "0912345678" },
    })

    expect(exception.name).not.toContain("person@example.com")
    expect(context?.urlPath).toBe("/u/<email>")
    expect(context?.userAgent).toContain("<n>")
    expect(JSON.stringify(context)).toContain("<n>")
  })

  it("normalizes routes to pathnames without query strings", () => {
    expect(sanitizeRoute("/api/x?token=secret")).toBe("/api/x")
    expect(sanitizeRoute("https://app.test/u/person@example.com")).toBe("/u/<email>")
  })

  it("keeps stack line numbers but redacts secrets", () => {
    const result = sanitizeException({
      name: "Error",
      message: "failed at 1234 for person@example.com",
      stack:
        "Error\n    at GET (app/api/x/route.ts:42:7) token=abcdefabcdefabcdefabcdefabcdefabcdef",
    })

    expect(result.message).toContain("<n>")
    expect(result.message).not.toContain("person@example.com")
    expect(result.stack).toContain(":42:7")
    expect(result.stack).not.toContain("abcdefabcdefabcdefabcdefabcdefabcdef")
  })
})
