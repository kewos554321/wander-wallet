import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/db", () => ({
  prisma: {
    exceptionLog: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}))

import { prisma } from "@/lib/db"
import { GET } from "@/app/api/admin/exceptions/route"
import { GET as GET_ONE, PATCH } from "@/app/api/admin/exceptions/[id]/route"

const row = { id: "log-1", name: "TypeError", resolvedAt: null }

describe("admin exception APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("lists with search, filters and pagination", async () => {
    vi.mocked(prisma.exceptionLog.findMany).mockResolvedValue([row] as never)
    vi.mocked(prisma.exceptionLog.count).mockResolvedValue(1)

    const response = await GET(
      new NextRequest(
        "http://localhost/api/admin/exceptions?q=Type&source=server&status=open&limit=10&offset=5"
      )
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ items: [row], total: 1 })
    expect(prisma.exceptionLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 10, skip: 5 })
    )
  })

  it("returns 404 for a missing row", async () => {
    vi.mocked(prisma.exceptionLog.findUnique).mockResolvedValue(null)

    const response = await GET_ONE(
      new NextRequest("http://localhost/api/admin/exceptions/missing"),
      { params: Promise.resolve({ id: "missing" }) }
    )

    expect(response.status).toBe(404)
  })

  it("marks resolved and unresolved", async () => {
    vi.mocked(prisma.exceptionLog.findUnique).mockResolvedValue(row as never)
    vi.mocked(prisma.exceptionLog.update).mockResolvedValue({
      ...row,
      resolvedAt: new Date(),
    } as never)

    const response = await PATCH(
      new NextRequest("http://localhost/api/admin/exceptions/log-1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resolved: true }),
      }),
      { params: Promise.resolve({ id: "log-1" }) }
    )

    expect(response.status).toBe(200)
    expect(prisma.exceptionLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ resolvedAt: expect.any(Date) }),
      })
    )
  })
})
