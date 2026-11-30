import { NextResponse } from "next/server"
import {
  sendExceptionAlertDetailed,
  type ExceptionAlert,
} from "@/lib/monitoring/email"

function getEnvironment(): string {
  return process.env.VERCEL_ENV || process.env.NODE_ENV || "development"
}

function buildTestAlert(): ExceptionAlert {
  const now = new Date()
  return {
    environment: getEnvironment(),
    kind: "test",
    name: "SyntheticAlertTest",
    route: "/admin/exceptions",
    method: "POST",
    status: 500,
    occurrences: 1,
    firstSeenAt: now,
    lastSeenAt: now,
    fingerprint: "manual-test-alert",
  }
}

export async function POST(): Promise<NextResponse> {
  const alert = buildTestAlert()
  const result = await sendExceptionAlertDetailed(alert)

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        skipped: result.skipped,
        to: process.env.ALERT_EMAIL_TO ?? null,
        environment: alert.environment,
        error: result.error ?? "寄送失敗",
      },
      { status: result.skipped ? 500 : 502 }
    )
  }

  return NextResponse.json({
    ok: true,
    to: process.env.ALERT_EMAIL_TO ?? null,
    environment: alert.environment,
  })
}
