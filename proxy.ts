import { NextResponse, type NextRequest } from "next/server"

const ADMIN_PREFIXES = ["/admin", "/api/admin"]

function isAdminPath(pathname: string): boolean {
  return ADMIN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function safeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false

  let difference = 0
  for (let index = 0; index < left.length; index++) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}

function parseBasicAuth(header: string | null): { user: string; password: string } | null {
  if (!header?.startsWith("Basic ")) return null

  try {
    const decoded = atob(header.slice(6))
    const separator = decoded.indexOf(":")
    if (separator < 0) return null
    return {
      user: decoded.slice(0, separator),
      password: decoded.slice(separator + 1),
    }
  } catch {
    return null
  }
}

function requestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function unauthorized(id: string): NextResponse {
  return new NextResponse("Unauthorized", {
    status: 401,
    headers: {
      "www-authenticate": 'Basic realm="Wander Wallet Admin"',
      "x-request-id": id,
    },
  })
}

export function proxy(request: NextRequest): NextResponse {
  const id = requestId()
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-request-id", id)

  if (isAdminPath(request.nextUrl.pathname)) {
    const adminUser = process.env.ADMIN_USER
    const adminPassword = process.env.ADMIN_PASSWORD
    if (!adminUser || !adminPassword) return unauthorized(id)

    const credentials = parseBasicAuth(request.headers.get("authorization"))
    if (
      !credentials ||
      !safeEqual(credentials.user, adminUser) ||
      !safeEqual(credentials.password, adminPassword)
    ) {
      return unauthorized(id)
    }
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })
  response.headers.set("x-request-id", id)
  return response
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)",
  ],
}
