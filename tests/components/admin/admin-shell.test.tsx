import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { usePathname } from "next/navigation"

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }))

import { AdminShell } from "@/components/admin/admin-shell"
import DemoAdminLayout from "@/app/demo/admin/layout"

describe("AdminShell", () => {
  beforeEach(() => {
    vi.mocked(usePathname).mockReturnValue("/admin/ads")
  })

  it("shows the real exception page next to ads", () => {
    render(
      <AdminShell>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /廣告管理/ })).toHaveAttribute("href", "/admin/ads")
    expect(screen.getByRole("link", { name: /例外紀錄/ })).toHaveAttribute("href", "/admin/exceptions")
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

  it("marks the demo exception route active", () => {
    vi.mocked(usePathname).mockReturnValue("/demo/admin/exceptions")

    render(
      <AdminShell demo>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /例外紀錄/ })).toHaveAttribute("aria-current", "page")
  })

  it("offers a way back to the demo index", () => {
    render(
      <AdminShell demo>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /回 Demo 目錄/ })).toHaveAttribute("href", "/demo")
  })

  it("renders the demo admin inside a v1 token island", () => {
    const { container } = render(
      <DemoAdminLayout>
        <p>content</p>
      </DemoAdminLayout>
    )

    expect(container.querySelector('[data-ui="v1"]')).toBeInTheDocument()
  })
})
