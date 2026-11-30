import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { usePathname } from "next/navigation"

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }))

import { AdminShell } from "@/components/admin/admin-shell"

describe("AdminShell", () => {
  beforeEach(() => {
    vi.mocked(usePathname).mockReturnValue("/admin/ads")
  })

  it("keeps the real admin nav unchanged in Phase 0", () => {
    render(
      <AdminShell>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /廣告管理/ })).toHaveAttribute("href", "/admin/ads")
    expect(screen.queryByRole("link", { name: /例外紀錄/ })).not.toBeInTheDocument()
  })

  it("adds the demo exception route next to ads and marks fake data", () => {
    vi.mocked(usePathname).mockReturnValue("/demo/admin/exceptions")

    render(
      <AdminShell demo>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /廣告管理/ })).toHaveAttribute("href", "/admin/ads")
    expect(screen.getByRole("link", { name: /例外紀錄/ })).toHaveAttribute("href", "/demo/admin/exceptions")
    expect(screen.getByText("Demo 預覽・假資料")).toBeInTheDocument()
  })

  it("marks a nested ads route active", () => {
    vi.mocked(usePathname).mockReturnValue("/admin/ads/abc")

    render(
      <AdminShell>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /廣告管理/ })).toHaveAttribute("aria-current", "page")
  })
})
