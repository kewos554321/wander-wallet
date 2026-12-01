import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import GuideIndexPage, { metadata } from "@/app/guide/page"

describe("/guide", () => {
  it("renders the guide hub with links to every article", () => {
    render(<GuideIndexPage />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("旅遊分帳教學")
    expect(screen.getByRole("link", { name: /旅遊分帳怎麼算/ })).toHaveAttribute(
      "href",
      "/guide/travel-split-bill"
    )
    expect(screen.getByRole("link", { name: /LINE 群組分帳/ })).toHaveAttribute(
      "href",
      "/guide/line-group-split"
    )
    expect(screen.getByRole("link", { name: /多幣別分帳/ })).toHaveAttribute(
      "href",
      "/guide/multi-currency-trip"
    )
  })

  it("keeps its own canonical", () => {
    expect(metadata.alternates?.canonical).toBe("/guide")
  })
})
