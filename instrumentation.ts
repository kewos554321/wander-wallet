interface InstrumentationRequest {
  path: string
  method: string
  headers: Record<string, string | string[] | undefined>
}

interface InstrumentationErrorContext {
  routePath: string
  routeType: string
  renderSource?: string
}

function headerValue(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | null {
  const value = headers[name] ?? headers[name.toLowerCase()]
  return Array.isArray(value) ? value[0] ?? null : value ?? null
}

export async function onRequestError(
  error: unknown,
  request: InstrumentationRequest,
  context: InstrumentationErrorContext
): Promise<void> {
  if (process.env.NEXT_RUNTIME === "edge") return

  const { reportException } = await import("@/lib/monitoring/report")

  await reportException(error, {
    source: "server",
    route: context.routePath,
    method: request.method,
    status: 500,
    requestId: headerValue(request.headers, "x-request-id"),
    context: {
      routeType: context.routeType,
      renderSource: context.renderSource,
    },
  })
}
