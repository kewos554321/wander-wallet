import {
  redactString,
  sanitizeRoute,
} from "@/lib/monitoring/sanitize"

export interface ExceptionAlert {
  environment: string
  kind?: "alert" | "test"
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
  const isTest = alert.kind === "test"
  const label = isTest ? "測試告警" : "例外告警"
  const subject = `[Wander Wallet][${label}][${alert.environment}] ${safeName} @ ${safeRoute ?? "unknown"} (x${alert.occurrences})`
  const detailUrl = `${appUrl.replace(/\/$/, "")}/admin/exceptions?q=${encodeURIComponent(alert.fingerprint)}`
  const intro = isTest
    ? "🧪 Wander Wallet 測試告警\n\n這是管理員手動觸發的測試通知，不是真實錯誤。"
    : "⚠️ Wander Wallet 系統例外告警\n\n這是系統自動發送的例外通知，請盡快確認。"

  const text = [
    intro,
    "",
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

export interface ExceptionAlertSendResult {
  ok: boolean
  skipped: boolean
  status: number | null
  error: string | null
}

export async function sendExceptionAlertDetailed(
  alert: ExceptionAlert
): Promise<ExceptionAlertSendResult> {
  const apiKey = process.env.RESEND_API_KEY
  const to = process.env.ALERT_EMAIL_TO
  const from = process.env.ALERT_EMAIL_FROM
  if (!apiKey || !to || !from) {
    return {
      ok: false,
      skipped: true,
      status: null,
      error: "缺少 RESEND_API_KEY、ALERT_EMAIL_TO 或 ALERT_EMAIL_FROM",
    }
  }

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

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        message?: string
      } | null
      return {
        ok: false,
        skipped: false,
        status: response.status,
        error:
          payload?.message ||
          response.statusText ||
          `Resend 寄送失敗（HTTP ${response.status}）`,
      }
    }

    return { ok: true, skipped: false, status: response.status, error: null }
  } catch (error) {
    console.error("[monitoring] failed to send exception email:", error)
    return {
      ok: false,
      skipped: false,
      status: null,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export async function sendExceptionAlert(alert: ExceptionAlert): Promise<boolean> {
  const result = await sendExceptionAlertDetailed(alert)
  return result.ok
}
