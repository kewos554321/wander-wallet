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
})
