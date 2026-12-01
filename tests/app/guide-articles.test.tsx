import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import TravelSplitPage, { metadata as travelMetadata } from "@/app/guide/travel-split-bill/page"
import LineGroupPage, { metadata as lineMetadata } from "@/app/guide/line-group-split/page"
import MultiCurrencyPage, { metadata as currencyMetadata } from "@/app/guide/multi-currency-trip/page"

const cases = [
  {
    name: "travel-split-bill",
    page: <TravelSplitPage />,
    metadata: travelMetadata,
    canonical: "/guide/travel-split-bill",
    h1: /旅遊分帳怎麼算/,
  },
  {
    name: "line-group-split",
    page: <LineGroupPage />,
    metadata: lineMetadata,
    canonical: "/guide/line-group-split",
    h1: /LINE 群組分帳/,
  },
  {
    name: "multi-currency-trip",
    page: <MultiCurrencyPage />,
    metadata: currencyMetadata,
    canonical: "/guide/multi-currency-trip",
    h1: /多幣別分帳/,
  },
]

describe.each(cases)("guide article $name", ({ page, metadata, canonical, h1 }) => {
  it("uses its own canonical and title", () => {
    expect(metadata.alternates?.canonical).toBe(canonical)
    expect(metadata.title).toBeTruthy()
  })

  it("renders a single h1 and article schema", () => {
    const { container } = render(page)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(h1)
    const types = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map(
      (node) => JSON.parse(node.innerHTML)["@type"]
    )
    expect(types).toContain("Article")
    expect(types).toContain("BreadcrumbList")
  })
})
