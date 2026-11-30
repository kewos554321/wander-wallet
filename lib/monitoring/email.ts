import {
  redactString,
  sanitizeRoute,
} from "@/lib/monitoring/sanitize"

export interface ExceptionAlert {
  environment: string
  name: string
  route: string | null
  method: string | null
  status: number | null
  occurrences: number
  firstSeenAt: Date
  lastSeenAt: Date
  fingerprint: string
}

function formatTime(value: Date): string {
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Taipei",
  }).format(value)
}

function appBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }
  return "http://localhost:3000"
}

export function formatExceptionAlert(
  alert: ExceptionAlert,
  appUrl: string
): { subject: string; text: string } {
  const safeName = redactString(alert.name, { numbers: true })
  const safeRoute = sanitizeRoute(alert.route)
  const subject = `[Wander Wallet][${alert.environment}] ${safeName} @ ${safeRoute ?? "unknown"} (x${alert.occurrences})`
  const detailUrl = `${appUrl.replace(/\/$/, "")}/admin/exceptions?q=${encodeURIComponent(alert.fingerprint)}`

  const text = [
    `環境：${alert.environment}`,
    `錯誤：${safeName}`,
    `Route：${safeRoute ?? "—"}`,
    `Method：${alert.method ?? "—"}`,
    `Status：${alert.status ?? "—"}`,
    `發生次數：${alert.occurrences}`,
    `第一次：${formatTime(alert.firstSeenAt)}`,
    `最後一次：${formatTime(alert.lastSeenAt)}`,
    "",
    `查看詳情：${detailUrl}`,
  ].join("\n")

  return { subject, text }
}

export async function sendExceptionAlert(alert: ExceptionAlert): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY
  const to = process.env.ALERT_EMAIL_TO
  const from = process.env.ALERT_EMAIL_FROM
  if (!apiKey || !to || !from) return false

  const { subject, text } = formatExceptionAlert(alert, appBaseUrl())

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(5000),
    })

    return response.ok
  } catch (error) {
    console.error("[monitoring] failed to send exception email:", error)
    return false
  }
}
