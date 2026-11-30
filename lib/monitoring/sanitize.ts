const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const LINE_ID_RE = /\bU[0-9a-f]{32}\b/gi
const LONG_HEX_RE = /\b[0-9a-f]{32,}\b/gi
const NUMBER_RE = /\b\d{4,}\b/g
const SENSITIVE_KEY_RE = /authorization|cookie|token|secret|password|api[-_]?key|signature/i

const ALLOWED_CONTEXT_KEYS = new Set([
  "routeType",
  "renderSource",
  "userAgent",
  "runtime",
  "release",
  "tags",
  "urlPath",
])

function toPathname(value: string): string {
  try {
    return new URL(value).pathname
  } catch {
    return value.split("?")[0].split("#")[0]
  }
}

export function redactString(value: string, options: { numbers: boolean }): string {
  const redacted = value
    .replace(EMAIL_RE, "<email>")
    .replace(LINE_ID_RE, "<line-user>")
    .replace(LONG_HEX_RE, "<token>")

  return options.numbers ? redacted.replace(NUMBER_RE, "<n>") : redacted
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > 3) return null

  if (typeof value === "string") {
    return redactString(value, { numbers: true })
  }

  if (typeof value === "number" || typeof value === "boolean" || value === null) {
    return value
  }

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1))
  }

  if (typeof value === "object") {
    const result: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(key)) continue
      result[key] = sanitizeValue(item, depth + 1)
    }
    return result
  }

  return null
}

export function sanitizeException(input: {
  name: string
  message: string
  stack?: string | null
}): { name: string; message: string; stack: string | null } {
  return {
    name: redactString(input.name || "Error", { numbers: true }).slice(0, 200),
    message: redactString(input.message, { numbers: true }).slice(0, 2000),
    stack: input.stack
      ? redactString(input.stack, { numbers: false }).slice(0, 8000)
      : null,
  }
}

export function sanitizeContext(context: unknown): Record<string, unknown> | null {
  if (!context || typeof context !== "object" || Array.isArray(context)) {
    return null
  }

  const result: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(context as Record<string, unknown>)) {
    if (!ALLOWED_CONTEXT_KEYS.has(key) || SENSITIVE_KEY_RE.test(key)) continue
    if (value === undefined) continue

    if (key === "urlPath" && typeof value === "string") {
      result[key] = redactString(toPathname(value), { numbers: true })
      continue
    }

    result[key] = sanitizeValue(value, 0)
  }

  return JSON.stringify(result).length > 8000 ? { truncated: true } : result
}

export function sanitizeRoute(value: string | null | undefined): string | null {
  if (!value) return null
  return redactString(toPathname(value), { numbers: true }).slice(0, 500)
}
