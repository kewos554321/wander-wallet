import { afterEach, describe, expect, it, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import Page from "@/app/admin/exceptions/page"

describe("admin exceptions page", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("posts to the test-alert endpoint and shows the result", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/api/admin/exceptions/test-alert")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, to: "me@example.com" }),
        }
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({ items: [] }),
      }
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<Page />)

    fireEvent.click(await screen.findByRole("button", { name: "寄送測試告警" }))

    expect(await screen.findByTestId("test-alert-result")).toHaveTextContent(
      "已寄出測試告警到 me@example.com"
    )
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/exceptions/test-alert",
      expect.objectContaining({ method: "POST" })
    )
  })

  it("shows the server error when the test alert fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith("/api/admin/exceptions/test-alert")) {
          return {
            ok: false,
            status: 502,
            json: async () => ({ ok: false, error: "The domain is not verified" }),
          }
        }

        return { ok: true, status: 200, json: async () => ({ items: [] }) }
      })
    )

    render(<Page />)

    fireEvent.click(await screen.findByRole("button", { name: "寄送測試告警" }))

    expect(await screen.findByTestId("test-alert-result")).toHaveTextContent(
      "The domain is not verified"
    )
  })
})
