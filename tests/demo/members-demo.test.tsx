import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import MembersDemoPage from "@/app/demo/members/page"

vi.mock("next/font/google", () => ({
  Noto_Serif_TC: () => ({ variable: "font-var-serif" }),
  Noto_Sans_TC: () => ({ variable: "font-var-sans" }),
}))

describe("members demo", () => {
  it("renames a placeholder companion in place", () => {
    render(<MembersDemoPage />)

    fireEvent.click(within(screen.getByTestId("member-ming")).getByRole("button", { name: "改名阿明" }))
    const input = screen.getByLabelText("名稱")
    expect(input).toHaveValue("阿明")

    fireEvent.change(input, { target: { value: "阿明哥" } })
    fireEvent.click(screen.getByRole("button", { name: "儲存" }))

    expect(within(screen.getByTestId("member-ming")).getByText("阿明哥")).toBeInTheDocument()
    expect(screen.getByText("旅伴組成 · 5 位旅伴")).toBeInTheDocument()
  })

  it("removes a companion who has no expense records", () => {
    render(<MembersDemoPage />)

    fireEvent.click(within(screen.getByTestId("member-bao")).getByRole("button", { name: "移除小寶" }))
    expect(screen.getByRole("dialog", { name: "移除旅伴" })).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "確定移除" }))
    expect(screen.queryByTestId("member-bao")).not.toBeInTheDocument()
    expect(screen.getByText("旅伴組成 · 4 位旅伴")).toBeInTheDocument()
  })

  it("blocks removal and lists the expenses without leaving the page", () => {
    render(<MembersDemoPage />)

    fireEvent.click(within(screen.getByTestId("member-ming")).getByRole("button", { name: "移除阿明" }))
    expect(screen.getByRole("dialog", { name: "無法移除旅伴" })).toBeInTheDocument()
    expect(screen.getByText(/3 筆付款/)).toBeInTheDocument()
    expect(screen.getByText(/12 筆分攤/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "確定移除" })).not.toBeInTheDocument()
    expect(screen.queryByText("地鐵一日券")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "查看是哪幾筆支出" }))
    expect(screen.getAllByText("地鐵一日券").length).toBeGreaterThan(0)
    const dialog = screen.getByRole("dialog", { name: "無法移除旅伴" })
    expect(within(dialog).queryByRole("button", { name: /^調整/ })).not.toBeInTheDocument()
    expect(within(dialog).queryAllByRole("link")).toHaveLength(0)

    fireEvent.click(screen.getByRole("button", { name: "知道了" }))
    expect(screen.getByTestId("member-ming")).toBeInTheDocument()
  })
})
