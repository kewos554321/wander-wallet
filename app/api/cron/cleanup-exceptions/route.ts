import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

function retentionDays(): number {
  const parsed = Number(process.env.EXCEPTION_RETENTION_DAYS ?? 90)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 90
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "未授權" }, { status: 401 })
  }

  const cutoff = new Date(Date.now() - retentionDays() * 86_400_000)
  const result = await prisma.exceptionLog.deleteMany({
    where: { lastSeenAt: { lt: cutoff } },
  })

  return NextResponse.json({ deleted: result.count })
}
