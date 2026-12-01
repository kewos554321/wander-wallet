import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock("@/components/system/theme-provider", () => ({
  useTheme: () => ({ theme: "light", setTheme: vi.fn() }),
}))

import HomePage from "@/app/page"

describe("landing page internal links", () => {
  it("links to the guide hub and every article", () => {
    render(<HomePage />)
    expect(screen.getAllByRole("link", { name: /旅遊分帳怎麼算/ })[0]).toHaveAttribute(
      "href",
      "/guide/travel-split-bill"
    )
    expect(screen.getAllByRole("link", { name: /LINE 群組分帳/ })[0]).toHaveAttribute(
      "href",
      "/guide/line-group-split"
    )
    expect(screen.getAllByRole("link", { name: /多幣別分帳/ })[0]).toHaveAttribute(
      "href",
      "/guide/multi-currency-trip"
    )
    expect(
      screen
        .getAllByRole("link", { name: /教學/ })
        .some((anchor) => anchor.getAttribute("href") === "/guide")
    ).toBe(true)
  })
})
