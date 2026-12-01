import { NextResponse, type NextRequest } from "next/server"

const ADMIN_PREFIXES = ["/admin", "/api/admin"]
const LIFF_STATE_PARAM = "liff.state"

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

/**
 * Resolve a LIFF deep link before the endpoint root renders.
 *
 * After LINE login the browser lands on `/?liff.state=<path>&code=...`. The
 * LIFF SDK would exchange the code, then reload `<path>` — showing the landing
 * page in between. Redirecting on the server skips that extra page load while
 * keeping every OAuth param so `liff.init()` can still exchange the code on the
 * destination page.
 */
function liffDeepLinkTarget(request: NextRequest): URL | null {
  const { origin, pathname, searchParams } = request.nextUrl
  const state = searchParams.get(LIFF_STATE_PARAM)

  // LIFF returns to the endpoint root; other paths are already the target.
  if (!state || pathname !== "/") return null
  // Only same-origin absolute paths. `//host` is protocol-relative to `new URL`.
  if (!state.startsWith("/") || state.startsWith("//")) return null
  // Let the LIFF SDK surface OAuth failures instead of hiding them.
  if (searchParams.has("error") || searchParams.has("liffOAuth2Error")) return null
  // Sub-window flows must keep their liff.state untouched.
  if (searchParams.has("liff.subwindow.identifier")) return null

  let target: URL
  try {
    target = new URL(state, origin)
  } catch {
    return null
  }

  if (target.origin !== origin || target.pathname === "/") return null

  for (const [key, value] of searchParams) {
    if (key !== LIFF_STATE_PARAM && !target.searchParams.has(key)) {
      target.searchParams.append(key, value)
    }
  }

  return target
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
  const liffTarget = liffDeepLinkTarget(request)
  if (liffTarget) return NextResponse.redirect(liffTarget, 307)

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
