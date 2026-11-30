import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { useMeasuredHeight } from "@/lib/hooks/useMeasuredHeight"

function Probe() {
  const { ref, height } = useMeasuredHeight<HTMLDivElement>()
  return <div ref={ref} data-testid="probe" data-height={height} />
}

describe("useMeasuredHeight", () => {
  it("measures the element height on mount", () => {
    const rect = {
      x: 0,
      y: 0,
      width: 0,
      height: 123,
      top: 0,
      right: 0,
      bottom: 123,
      left: 0,
      toJSON: () => ({}),
    } as DOMRect
    const spy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(rect)

    try {
      render(<Probe />)
      expect(screen.getByTestId("probe")).toHaveAttribute("data-height", "123")
    } finally {
      spy.mockRestore()
    }
  })
})
