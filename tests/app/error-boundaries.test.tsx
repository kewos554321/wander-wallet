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
