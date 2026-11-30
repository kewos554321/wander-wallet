import { NextRequest, NextResponse } from "next/server"
import { apiError } from "@/lib/monitoring/api-error"
import { getAuthUser } from "@/lib/auth"
import { parseExpenses, type MemberInfo } from "@/lib/ai/expense-parser"

interface RequestBody {
  transcript: string
  members: MemberInfo[]
  currentUserMemberId: string
  defaultCurrency?: string
}

/**
 * POST /api/voice/parse
 * 使用 AI 解析語音/文字輸入的支出內容
 */
export async function POST(req: NextRequest) {
  try {
    // 驗證身份
    const authUser = await getAuthUser(req)
    if (!authUser) {
      return NextResponse.json({ error: "未授權" }, { status: 401 })
    }

    // 解析請求
    const body: RequestBody = await req.json()
    const { transcript, members, currentUserMemberId, defaultCurrency } = body

    // 驗證輸入
    if (!transcript?.trim()) {
      return NextResponse.json(
        { error: "請輸入或說出消費內容" },
        { status: 400 }
      )
    }

    if (!members || members.length === 0) {
      return NextResponse.json(
        { error: "旅程沒有旅伴" },
        { status: 400 }
      )
    }

    // 取得目前用戶名字
    const currentMember = members.find((m) => m.id === currentUserMemberId)
    const currentUserName = currentMember?.displayName || "我"

    // 使用 LangChain 解析（支援多筆）
    const result = await parseExpenses({
      transcript,
      members,
      currentUserName,
      defaultCurrency,
    })

    return NextResponse.json({
      success: true,
      data: result,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "解析失敗，請重試"

    return apiError(error, {
      message,
      route: "/api/voice/parse",
      method: "POST",
      request: req,
    })
  }
}
