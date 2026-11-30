import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"

const patchSchema = z.object({ resolved: z.boolean() }).strict()

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(
  _request: NextRequest,
  { params }: RouteContext
): Promise<NextResponse> {
  const { id } = await params
  const item = await prisma.exceptionLog.findUnique({ where: { id } })

  if (!item) {
    return NextResponse.json({ error: "找不到例外紀錄" }, { status: 404 })
  }

  return NextResponse.json(item)
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
): Promise<NextResponse> {
  const { id } = await params
  const body = await request.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json({ error: "無效的請求" }, { status: 400 })
  }

  const existing = await prisma.exceptionLog.findUnique({ where: { id } })
  if (!existing) {
    return NextResponse.json({ error: "找不到例外紀錄" }, { status: 404 })
  }

  const updated = await prisma.exceptionLog.update({
    where: { id },
    data: {
      resolvedAt: parsed.data.resolved ? new Date() : null,
    },
  })

  return NextResponse.json(updated)
}
