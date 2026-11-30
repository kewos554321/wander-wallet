import { describe, it, expect } from "vitest"
import { createFingerprint, normalizeMessage } from "@/lib/monitoring/fingerprint"

describe("fingerprint", () => {
  it("normalizes ids and numbers", () => {
    expect(normalizeMessage("failed 550e8400-e29b-41d4-a716-446655440000 at 1234")).toBe(
      "failed <uuid> at <n>"
    )
  })

  it("groups the same error and separates routes", () => {
    const base = {
      source: "server",
      name: "TypeError",
      message: "read 1234",
      stack: "at GET (app/api/a/route.ts:1:1)",
    }
    expect(createFingerprint({ ...base, route: "/api/a" })).toBe(
      createFingerprint({ ...base, route: "/api/a" })
    )
    expect(createFingerprint({ ...base, route: "/api/a" })).not.toBe(
      createFingerprint({ ...base, route: "/api/b" })
    )
  })
})
