import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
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
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ items: [row], total: 1 }), { status: 200 })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ ...row, resolvedAt: new Date().toISOString() }), {
            status: 200,
          })
        )
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("loads rows and resolves them", async () => {
    const { default: Page } = await import("@/app/admin/exceptions/page")
    render(<Page />)

    await waitFor(() =>
      expect(screen.getByTestId("exception-row-log-1")).toBeInTheDocument()
    )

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
