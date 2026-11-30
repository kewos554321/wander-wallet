import { describe, it, expect, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/auth", () => ({
  getAuthUser: vi.fn().mockRejectedValue(new Error("auth lookup failed")),
}))

import { POST } from "@/app/api/voice/transcribe/route"

describe("POST /api/voice/transcribe", () => {
  it("returns 500 when the handler throws", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/voice/transcribe", { method: "POST" })
    )

    expect(response.status).toBe(500)
  })
})
