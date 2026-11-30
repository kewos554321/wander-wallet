import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { ExceptionsView } from "@/components/admin/exceptions/exceptions-view"
import { EXCEPTION_FIXTURES } from "@/app/demo/admin/exceptions/fixtures"

describe("ExceptionsView", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("renders every fixture row", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    expect(screen.getAllByTestId(/^exception-row-/)).toHaveLength(EXCEPTION_FIXTURES.length)
  })

  it("filters by search, source and status", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    fireEvent.change(screen.getByPlaceholderText("搜尋錯誤名稱、訊息或 route"), {
      target: { value: "Prisma" },
    })
    expect(screen.getByTestId("exception-row-ex-3")).toBeInTheDocument()
    expect(screen.queryByTestId("exception-row-ex-1")).not.toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText("搜尋錯誤名稱、訊息或 route"), {
      target: { value: "" },
    })
    fireEvent.change(screen.getByLabelText("來源"), { target: { value: "client" } })
    expect(screen.queryByTestId("exception-row-ex-1")).not.toBeInTheDocument()
    expect(screen.getByTestId("exception-row-ex-2")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("狀態"), { target: { value: "resolved" } })
    expect(screen.getByTestId("exception-row-ex-4")).toBeInTheDocument()
    expect(screen.queryByTestId("exception-row-ex-2")).not.toBeInTheDocument()
  })

  it("matches a fingerprint from the email deep link", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} initialQuery="demo-fp-prisma-settle" />)

    expect(screen.getByTestId("exception-row-ex-3")).toBeInTheDocument()
    expect(screen.queryByTestId("exception-row-ex-1")).not.toBeInTheDocument()
  })

  it("updates the filter when initialQuery changes", () => {
    const { rerender } = render(
      <ExceptionsView items={EXCEPTION_FIXTURES} initialQuery="Prisma" />
    )

    expect(screen.getByTestId("exception-row-ex-3")).toBeInTheDocument()

    rerender(<ExceptionsView items={EXCEPTION_FIXTURES} initialQuery="ChunkLoad" />)

    expect(screen.getByTestId("exception-row-ex-2")).toBeInTheDocument()
    expect(screen.queryByTestId("exception-row-ex-3")).not.toBeInTheDocument()
  })

  it("opens details and resolves an item", () => {
    const onResolve = vi.fn()
    render(<ExceptionsView items={EXCEPTION_FIXTURES} onResolve={onResolve} />)

    fireEvent.click(screen.getByTestId("exception-row-ex-1"))

    expect(screen.getByTestId("exception-detail")).toHaveTextContent(
      "Cannot read properties of undefined"
    )
    expect(screen.getByTestId("exception-stack")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "標記已處理" }))
    expect(onResolve).toHaveBeenCalledWith("ex-1", true)
  })

  it("formats timestamps in Asia/Taipei regardless of host timezone", () => {
    vi.stubEnv("TZ", "UTC")
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    expect(screen.getByText(/上午10:20/)).toBeInTheDocument()
  })

  it("shows the empty state when filters match nothing", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    fireEvent.change(screen.getByPlaceholderText("搜尋錯誤名稱、訊息或 route"), {
      target: { value: "no-such-error" },
    })

    expect(screen.getByText("目前沒有例外紀錄")).toBeInTheDocument()
  })

  it("sends a test alert from the header button", () => {
    const onTestAlert = vi.fn()
    render(
      <ExceptionsView
        items={[]}
        onTestAlert={onTestAlert}
        testAlertState={{ ok: true, message: "已寄出測試告警到 me@example.com" }}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "寄送測試告警" }))

    expect(onTestAlert).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId("test-alert-result")).toHaveTextContent(
      "已寄出測試告警到 me@example.com"
    )
  })

  it("disables the test alert button while sending", () => {
    render(<ExceptionsView items={[]} onTestAlert={vi.fn()} testAlertPending />)

    expect(screen.getByRole("button", { name: "寄送中…" })).toBeDisabled()
  })

  it("does not render the test alert button without a handler", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    expect(
      screen.queryByRole("button", { name: "寄送測試告警" })
    ).not.toBeInTheDocument()
  })
})
