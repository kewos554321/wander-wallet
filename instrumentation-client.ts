import { reportClientException } from "@/lib/monitoring/client"

const RECENT_WINDOW_MS = 5000
const recent = new Map<string, number>()

function errorKey(error: unknown): string {
  if (error instanceof Error) return `${error.name}:${error.message}`
  return String(error)
}

function shouldReport(error: unknown): boolean {
  const now = Date.now()
  const key = errorKey(error)
  const previous = recent.get(key)
  if (previous && now - previous < RECENT_WINDOW_MS) return false

  recent.set(key, now)
  for (const [storedKey, timestamp] of recent) {
    if (now - timestamp >= RECENT_WINDOW_MS) recent.delete(storedKey)
  }
  return true
}

function sameOrigin(filename: string): boolean {
  if (!filename) return true
  try {
    return new URL(filename, window.location.href).origin === window.location.origin
  } catch {
    return false
  }
}

export function installClientErrorReporting(): void {
  if (typeof window === "undefined") return

  window.addEventListener("error", (event) => {
    if (!event.error || !sameOrigin(event.filename) || !shouldReport(event.error)) return
    reportClientException(event.error, {
      context: {
        userAgent: navigator.userAgent,
        urlPath: window.location.pathname,
      },
    })
  })

  window.addEventListener("unhandledrejection", (event) => {
    if (!shouldReport(event.reason)) return
    reportClientException(event.reason, {
      context: {
        userAgent: navigator.userAgent,
        urlPath: window.location.pathname,
      },
    })
  })
}

installClientErrorReporting()
