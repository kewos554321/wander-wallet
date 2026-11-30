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
