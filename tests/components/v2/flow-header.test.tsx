import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { FlowHeader } from "@/components/v2/layout/flow-header"

describe("FlowHeader", () => {
  it("renders the title as a level-1 heading with the supplied leading control", () => {
    render(<FlowHeader title="AI 辨識結果" leading={<button aria-label="關閉">x</button>} />)

    expect(screen.getByRole("heading", { level: 1, name: "AI 辨識結果" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "關閉" })).toBeInTheDocument()
  })

  it("renders supplied actions next to the title", () => {
    render(
      <FlowHeader
        title="編輯支出"
        leading={<button aria-label="返回">←</button>}
        actions={<button>刪除</button>}
      />,
    )

    expect(screen.getByRole("button", { name: "刪除" })).toBeInTheDocument()
  })

  it("keeps the v2 serif token and allows a title override", () => {
    render(
      <FlowHeader
        title="結算"
        leading={null}
        titleClassName="text-[17px] font-semibold"
      />,
    )

    const title = screen.getByRole("heading", { level: 1, name: "結算" })
    expect(title.className).toContain("font-v2-serif")
    expect(title.className).toContain("text-[17px]")
  })
})
