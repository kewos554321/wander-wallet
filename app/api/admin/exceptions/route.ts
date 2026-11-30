import { Prisma } from "@prisma/client"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

function parseLimit(value: string | null): number {
  const parsed = Number.parseInt(value ?? "", 10)
  if (!Number.isFinite(parsed)) return 50
  return Math.min(Math.max(parsed, 1), 100)
}

function parseOffset(value: string | null): number {
  const parsed = Number.parseInt(value ?? "", 10)
  if (!Number.isFinite(parsed)) return 0
  return Math.max(parsed, 0)
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const q = searchParams.get("q")?.trim()
  const source = searchParams.get("source")
  const status = searchParams.get("status")
  const level = searchParams.get("level")
  const limit = parseLimit(searchParams.get("limit"))
  const offset = parseOffset(searchParams.get("offset"))

  const where: Prisma.ExceptionLogWhereInput = {}

  if (source) where.source = source
  if (level) where.level = level
  if (status === "open") where.resolvedAt = null
  if (status === "resolved") where.resolvedAt = { not: null }

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { message: { contains: q, mode: "insensitive" } },
      { route: { contains: q, mode: "insensitive" } },
      { fingerprint: { contains: q, mode: "insensitive" } },
    ]
  }

  const [items, total] = await Promise.all([
    prisma.exceptionLog.findMany({
      where,
      orderBy: { lastSeenAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.exceptionLog.count({ where }),
  ])

  return NextResponse.json({ items, total })
}
