import { NextRequest, NextResponse } from "next/server"
import { getAuthUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { apiError } from "@/lib/monitoring/api-error"

// 獲取旅程的操作歷史紀錄
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const authUser = await getAuthUser(req)
    if (!authUser) {
      return NextResponse.json({ error: "未授權" }, { status: 401 })
    }

    // 檢查用戶是否為旅程旅伴
    const membership = await prisma.projectMember.findFirst({
      where: {
        projectId: id,
        userId: authUser.id,
      },
    })

    if (!membership) {
      return NextResponse.json({ error: "無權限訪問此旅程" }, { status: 403 })
    }

    // 取得查詢參數
    const { searchParams } = new URL(req.url)
    const limit = parseInt(searchParams.get("limit") || "50", 10)
    const offset = parseInt(searchParams.get("offset") || "0", 10)
    const entityType = searchParams.get("entityType")
    const action = searchParams.get("action")

    // 建立查詢條件
    const where: {
      projectId: string
      entityType?: string
      action?: string
    } = {
      projectId: id,
    }

    if (entityType) {
      where.entityType = entityType
    }

    if (action) {
      where.action = action
    }

    // 獲取歷史紀錄
    const [logs, total] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        include: {
          actor: {
            select: {
              id: true,
              displayName: true,
              user: {
                select: {
                  id: true,
                  image: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        take: limit,
        skip: offset,
      }),
      prisma.activityLog.count({ where }),
    ])

    return NextResponse.json({
      logs,
      total,
      hasMore: offset + logs.length < total,
    })
  } catch (error) {
    return apiError(error, {
      message: "獲取歷史紀錄失敗",
      route: "/api/projects/[id]/activity-logs",
      method: "GET",
      request: req,
    })
  }
}
