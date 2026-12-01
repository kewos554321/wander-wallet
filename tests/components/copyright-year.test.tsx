import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"

import { CopyrightYear } from "@/components/system/copyright-year"

describe("CopyrightYear", () => {
  it("does not bake the year into the server-rendered HTML", () => {
    const html = renderToString(<p>© <CopyrightYear /> Wander Wallet</p>)
    expect(html).not.toContain(String(new Date().getFullYear()))
  })

  it("renders the current year after mounting", () => {
    render(<p>© <CopyrightYear /> Wander Wallet</p>)
    expect(screen.getByText(`© ${new Date().getFullYear()} Wander Wallet`)).toBeInTheDocument()
  })
})
