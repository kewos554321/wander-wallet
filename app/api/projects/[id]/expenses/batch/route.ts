import { NextRequest, NextResponse } from "next/server"
import { getAuthUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { apiError } from "@/lib/monitoring/api-error"
import { reportException } from "@/lib/monitoring/report"
import { createActivityLog } from "@/lib/activity-log"
import { deleteFile, extractKeyFromUrl } from "@/lib/r2"
import { primaryPayerId } from "@/lib/expense-payers"

// 批量刪除支出
export async function DELETE(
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

    const body = await req.json()
    const { expenseIds } = body

    if (!expenseIds || !Array.isArray(expenseIds) || expenseIds.length === 0) {
      return NextResponse.json({ error: "請提供要刪除的支出 ID" }, { status: 400 })
    }

    // 驗證所有支出都屬於該旅程（只取未刪除的）並獲取詳細資訊
    const expenses = await prisma.expense.findMany({
      where: {
        id: { in: expenseIds },
        projectId: id,
        deletedAt: null,
      },
      select: {
        id: true,
        image: true,
        description: true,
        amount: true,
        category: true,
        expenseDate: true,
        payers: {
          select: {
            memberId: true,
            amount: true,
            member: { select: { displayName: true } },
          },
        },
      },
    })

    const validIds = expenses.map(e => e.id)

    if (validIds.length === 0) {
      return NextResponse.json({ error: "找不到可刪除的支出" }, { status: 404 })
    }

    // 刪除 R2 圖片（並行處理）
    await Promise.all(
      expenses
        .filter(e => e.image)
        .map(async (e) => {
          const key = extractKeyFromUrl(e.image!)
          if (key) {
            try {
              await deleteFile(key)
            } catch (error) {
              await reportException(error, {
                source: "server",
                level: "warning",
                notify: false,
                route: "/api/projects/[id]/expenses/batch",
                method: "DELETE",
                context: { operation: "delete-r2-image" },
              })
            }
          }
        })
    )

    // 批量軟刪除
    const result = await prisma.expense.updateMany({
      where: {
        id: { in: validIds },
        projectId: id,
      },
      data: {
        deletedAt: new Date(),
        deletedByMemberId: membership.id,
      },
    })

    // 記錄操作歷史（包含每筆被刪除支出的 metadata 快照）
    await Promise.all(
      expenses.map((expense) =>
        createActivityLog({
          projectId: id,
          actorMemberId: membership.id,
          entityType: "expense",
          entityId: expense.id,
          action: "delete",
          changes: null,
          metadata: {
            description: expense.description,
            amount: Number(expense.amount),
            category: expense.category,
            payerName: (() => {
              const id = primaryPayerId(expense.payers.map((p) => ({ memberId: p.memberId, amount: Number(p.amount) })))
              return expense.payers.find((p) => p.memberId === id)?.member.displayName ?? "未知"
            })(),
            expenseDate: expense.expenseDate.toISOString(),
          },
        })
      )
    )

    return NextResponse.json({
      deleted: result.count,
      message: `已刪除 ${result.count} 筆支出`
    })
  } catch (error) {
    return apiError(error, {
      message: "批量刪除支出失敗",
      route: "/api/projects/[id]/expenses/batch",
      method: "DELETE",
      request: req,
    })
  }
}
