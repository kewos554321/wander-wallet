export interface ClientExceptionContext {
  route?: string
  requestId?: string
  context?: {
    userAgent?: string
    release?: string
    urlPath?: string
  }
}

function errorParts(error: unknown): { name: string; message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      name: error.name || "Error",
      message: error.message || "Unknown error",
      stack: error.stack,
    }
  }

  if (typeof error === "string") {
    return { name: "Error", message: error }
  }

  try {
    return { name: "Error", message: JSON.stringify(error) }
  } catch {
    return { name: "Error", message: String(error) }
  }
}

function newRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function reportClientException(
  error: unknown,
  options: ClientExceptionContext = {}
): void {
  if (typeof window === "undefined") return
  if (error instanceof Error && error.name === "AbortError") return

  const parts = errorParts(error)
  const payload = {
    ...parts,
    route: options.route ?? window.location.pathname,
    requestId: options.requestId ?? newRequestId(),
    context: {
      userAgent: navigator.userAgent,
      ...options.context,
    },
  }

  void fetch("/api/client-errors", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch((fetchError) => {
    console.error("[monitoring] failed to send client exception:", fetchError)
  })
}
