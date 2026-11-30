import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import DemoExceptionsPage from "@/app/demo/admin/exceptions/page"

describe("demo exception admin", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("renders fixture exceptions without fetching", () => {
    render(<DemoExceptionsPage />)

    expect(screen.getAllByTestId(/^exception-row-/)).toHaveLength(8)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it("resolves an item locally", () => {
    render(<DemoExceptionsPage />)

    fireEvent.click(screen.getByTestId("exception-row-ex-1"))
    fireEvent.click(screen.getByRole("button", { name: "標記已處理" }))

    expect(screen.getByRole("button", { name: "取消已處理" })).toBeInTheDocument()
    expect(globalThis.fetch).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "取消已處理" }))
    expect(screen.getByRole("button", { name: "標記已處理" })).toBeInTheDocument()
  })
})
