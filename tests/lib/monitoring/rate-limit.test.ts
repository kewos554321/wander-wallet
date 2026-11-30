import { describe, it, expect, beforeEach } from "vitest"
import { isRateLimited, resetRateLimit } from "@/lib/monitoring/rate-limit"

describe("rate limit", () => {
  beforeEach(() => resetRateLimit())

  it("limits after 20 requests in a minute", () => {
    for (let i = 0; i < 20; i++) {
      expect(isRateLimited("ip", 20, 60000, 1000)).toBe(false)
    }
    expect(isRateLimited("ip", 20, 60000, 1000)).toBe(true)
    expect(isRateLimited("ip", 20, 60000, 62000)).toBe(false)
  })
})
