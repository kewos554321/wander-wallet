import { NextRequest, NextResponse } from "next/server"
import { getAuthUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { apiError } from "@/lib/monitoring/api-error"

export interface MileageData {
  waypoints: string[]      // 站點名稱
  totalKm: number          // 總里程
  fuelPrice: number        // 油價 ($/L)
  fuelEfficiency: number   // 油耗 (km/L)
  participants: number     // 參與人數
}

// 獲取里程資料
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

    const membership = await prisma.projectMember.findFirst({
      where: {
        projectId: id,
        userId: authUser.id,
      },
    })

    if (!membership) {
      return NextResponse.json({ error: "無權限訪問此旅程" }, { status: 403 })
    }

    const project = await prisma.project.findUnique({
      where: { id },
      select: { mileageData: true },
    })

    if (!project) {
      return NextResponse.json({ error: "旅程不存在" }, { status: 404 })
    }

    const defaultData: MileageData = {
      waypoints: ["", ""],
      totalKm: 0,
      fuelPrice: 32,
      fuelEfficiency: 12,
      participants: 2,
    }

    return NextResponse.json(project.mileageData || defaultData)
  } catch (error) {
    return apiError(error, {
      message: "獲取里程資料失敗",
      route: "/api/projects/[id]/mileage",
      method: "GET",
      request: req,
    })
  }
}

// 更新里程資料
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const authUser = await getAuthUser(req)
    if (!authUser) {
      return NextResponse.json({ error: "未授權" }, { status: 401 })
    }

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
    const mileageData: MileageData = {
      waypoints: body.waypoints || [],
      totalKm: Number(body.totalKm) || 0,
      fuelPrice: Number(body.fuelPrice) || 32,
      fuelEfficiency: Number(body.fuelEfficiency) || 12,
      participants: Number(body.participants) || 2,
    }

    await prisma.project.update({
      where: { id },
      data: { mileageData: mileageData as object },
    })

    return NextResponse.json(mileageData)
  } catch (error) {
    return apiError(error, {
      message: "更新里程資料失敗",
      route: "/api/projects/[id]/mileage",
      method: "PUT",
      request: req,
    })
  }
}
