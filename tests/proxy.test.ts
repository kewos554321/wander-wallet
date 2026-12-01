import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"
import { proxy } from "@/proxy"

function basic(user: string, password: string) {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`
}

describe("proxy", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_USER", "admin")
    vi.stubEnv("ADMIN_PASSWORD", "secret")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("fails closed when credentials are not configured", () => {
    vi.stubEnv("ADMIN_USER", "")
    vi.stubEnv("ADMIN_PASSWORD", "")

    const response = proxy(new NextRequest("http://localhost:3000/admin"))
    expect(response.status).toBe(401)
  })

  it("rejects a bad password", () => {
    const request = new NextRequest("http://localhost:3000/admin", {
      headers: { authorization: basic("admin", "wrong") },
    })

    expect(proxy(request).status).toBe(401)
  })

  it("allows valid admin credentials and protects the API", () => {
    const request = new NextRequest("http://localhost:3000/api/admin/exceptions", {
      headers: { authorization: basic("admin", "secret") },
    })
    const response = proxy(request)

    expect(response.status).toBe(200)
    expect(response.headers.get("x-request-id")).toBeTruthy()
  })

  it("leaves the demo public", () => {
    const response = proxy(new NextRequest("http://localhost:3000/demo/admin/exceptions"))

    expect(response.status).toBe(200)
    expect(response.headers.get("x-request-id")).toBeTruthy()
  })

  describe("LIFF deep links", () => {
    it("redirects the endpoint root to the liff.state path", () => {
      const response = proxy(
        new NextRequest("http://localhost:3000/?liff.state=%2Fprojects")
      )

      expect(response.status).toBe(307)
      expect(response.headers.get("location")).toBe("http://localhost:3000/projects")
    })

    it("keeps OAuth callback params so the code can be exchanged on the target page", () => {
      const response = proxy(
        new NextRequest(
          "http://localhost:3000/?liff.state=%2Fprojects%2F42%3Ftab%3Dexpenses" +
            "&code=abc123&liffClientId=1234567890&liffRedirectUri=" +
            encodeURIComponent("https://localhost:3000?liff.state=%2Fprojects%2F42")
        )
      )

      const location = new URL(response.headers.get("location") ?? "")
      expect(response.status).toBe(307)
      expect(location.pathname).toBe("/projects/42")
      expect(location.searchParams.get("tab")).toBe("expenses")
      expect(location.searchParams.get("code")).toBe("abc123")
      expect(location.searchParams.get("liffClientId")).toBe("1234567890")
      expect(location.searchParams.get("liffRedirectUri")).toBe(
        "https://localhost:3000?liff.state=%2Fprojects%2F42"
      )
      expect(location.searchParams.has("liff.state")).toBe(false)
    })

    it("does not redirect protocol-relative or cross-origin states", () => {
      const protocolRelative = proxy(
        new NextRequest("http://localhost:3000/?liff.state=%2F%2Fevil.example")
      )
      const crossOrigin = proxy(
        new NextRequest("http://localhost:3000/?liff.state=https%3A%2F%2Fevil.example")
      )

      expect(protocolRelative.status).toBe(200)
      expect(crossOrigin.status).toBe(200)
    })

    it("leaves OAuth errors for the LIFF SDK to handle", () => {
      const response = proxy(
        new NextRequest(
          "http://localhost:3000/?liff.state=%2Fprojects&error=access_denied&liffOAuth2Error=1"
        )
      )

      expect(response.status).toBe(200)
    })
  })
})
