import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import {
  OrganizationJsonLd,
  WebApplicationJsonLd,
  ArticleJsonLd,
  BreadcrumbJsonLd,
} from "@/components/seo/json-ld"

function readSchema(container: HTMLElement, index = 0) {
  const scripts = container.querySelectorAll('script[type="application/ld+json"]')
  return JSON.parse(scripts[index].innerHTML)
}

describe("json-ld", () => {
  it("points the organization logo at the real icon path", () => {
    const { container } = render(<OrganizationJsonLd />)
    expect(readSchema(container).logo).toMatch(/\/icons\/icon-512x512\.png$/)
  })

  it("never ships a fabricated aggregate rating", () => {
    const { container } = render(<WebApplicationJsonLd />)
    const schema = readSchema(container)
    expect(schema.aggregateRating).toBeUndefined()
    expect(schema.inLanguage).toBe("zh-TW")
  })

  it("builds an Article schema with absolute page url", () => {
    const { container } = render(
      <ArticleJsonLd
        title="旅遊分帳怎麼算"
        description="說明"
        path="/guide/travel-split-bill"
        publishedAt="2026-12-01"
      />
    )
    const schema = readSchema(container)
    expect(schema["@type"]).toBe("Article")
    expect(schema.headline).toBe("旅遊分帳怎麼算")
    expect(schema.mainEntityOfPage).toMatch(/\/guide\/travel-split-bill$/)
    expect(schema.dateModified).toBe("2026-12-01")
  })

  it("keeps breadcrumb items ordered", () => {
    const { container } = render(
      <BreadcrumbJsonLd
        items={[
          { name: "首頁", url: "/" },
          { name: "教學", url: "/guide" },
        ]}
      />
    )
    expect(
      readSchema(container).itemListElement.map((i: { position: number }) => i.position)
    ).toEqual([1, 2])
  })
})
