import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { NotifyLineToggle } from "@/components/v2/expense-form/notify-line-toggle"

describe("NotifyLineToggle", () => {
  it("reflects the checked state and reports changes", () => {
    const onChange = vi.fn()
    render(
      <NotifyLineToggle
        checked
        onChange={onChange}
        description="新增後自動發送通知到群組"
      />,
    )

    const checkbox = screen.getByRole("checkbox", { name: /通知 LINE 群組/ })
    expect(checkbox).toBeChecked()
    expect(screen.getByText("新增後自動發送通知到群組")).toBeInTheDocument()

    fireEvent.click(checkbox)
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it("renders an unchecked state and keeps caller spacing classes", () => {
    const { container } = render(
      <NotifyLineToggle
        checked={false}
        onChange={vi.fn()}
        description="儲存後自動發送通知到群組"
        className="mx-4 mb-4"
      />,
    )

    expect(screen.getByRole("checkbox", { name: /通知 LINE 群組/ })).not.toBeChecked()
    expect(container.firstElementChild).toHaveClass("mx-4", "mb-4")
  })
})
