import { createHash } from "node:crypto"

const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const LINE_ID_RE = /\bU[0-9a-f]{32}\b/gi
const LONG_HEX_RE = /\b[0-9a-f]{32,}\b/gi
const NUMBER_RE = /\b\d{4,}\b/g

export function normalizeMessage(value: string): string {
  return value
    .replace(UUID_RE, "<uuid>")
    .replace(EMAIL_RE, "<email>")
    .replace(LINE_ID_RE, "<line-user>")
    .replace(LONG_HEX_RE, "<token>")
    .replace(NUMBER_RE, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500)
}

export function topStackFrame(stack: string | null | undefined): string {
  if (!stack) return ""

  const lines = stack
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

  const preferred = lines.find((line) => /\b(?:app|lib|components)\//.test(line))
  return (preferred ?? lines[0] ?? "").slice(0, 200)
}

export function createFingerprint(input: {
  source: string
  name: string
  message: string
  stack?: string | null
  route?: string | null
}): string {
  const payload = [
    input.source,
    input.name,
    normalizeMessage(input.message),
    topStackFrame(input.stack),
    input.route ?? "",
  ].join("|")

  return createHash("sha256").update(payload).digest("hex")
}
