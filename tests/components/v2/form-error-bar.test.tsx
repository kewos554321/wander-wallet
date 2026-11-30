import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { FormErrorBar } from "@/components/v2/expense-form/form-error-bar"

describe("FormErrorBar", () => {
  it("renders one alert with the message", () => {
    render(<FormErrorBar message="請填寫描述" />)

    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(screen.getByRole("alert")).toHaveTextContent("請填寫描述")
  })

  it("renders the action button only when an action is provided", () => {
    const onAction = vi.fn()
    const { unmount } = render(<FormErrorBar message="分帳金額不符" onAction={onAction} />)

    fireEvent.click(screen.getByRole("button", { name: "查看" }))
    expect(onAction).toHaveBeenCalledTimes(1)

    unmount()
    render(<FormErrorBar message="分帳金額不符" />)
    expect(screen.queryByRole("button", { name: "查看" })).not.toBeInTheDocument()
  })
})
