import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"

const mockAuthFetch = vi.fn()
const mockPush = vi.fn()
vi.mock("@/components/auth/liff-provider", () => ({
  useAuthFetch: () => mockAuthFetch,
  useLiff: () => ({ user: { id: "u1" } }),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }))

import { useProjectMembers, type MembersProject } from "@/lib/hooks/useProjectMembers"

const project: MembersProject = {
  id: "p1",
  name: "東京",
  createdBy: "u1",
  creator: { id: "u1", name: "Emma", email: "e@x.com" },
  joinMode: "both",
  members: [
    { id: "m1", userId: "u1", role: "owner", displayName: "Emma", claimedAt: null, user: { id: "u1", name: "Emma", email: "e@x.com", image: null } },
    { id: "m2", userId: null, role: "member", displayName: "阿凱", claimedAt: null, user: null },
  ],
  expenses: [
    {
      id: "e1",
      description: "晚餐",
      amount: 1280,
      currency: "JPY",
      expenseDate: "2026-10-08",
      payers: [{ memberId: "m2" }],
      participants: [{ memberId: "m1" }, { memberId: "m2" }],
    },
  ],
}

const ok = (body: unknown) => ({ ok: true, json: async () => body })
const fail = (body: unknown) => ({ ok: false, json: async () => body })

describe("useProjectMembers", () => {
  beforeEach(() => {
    mockAuthFetch.mockReset()
    mockPush.mockReset()
    vi.spyOn(window, "alert").mockImplementation(() => {})
  })

  it("loads the project and knows the owner", async () => {
    mockAuthFetch.mockResolvedValueOnce(ok(project))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.project?.members).toHaveLength(2)
    expect(result.current.isOwner).toBe(true)
    expect(result.current.currentUserId).toBe("u1")
  })

  it("is not owner for other users", async () => {
    mockAuthFetch.mockResolvedValueOnce(
      ok({
        ...project,
        createdBy: "u9",
        creator: { id: "u9", name: null, email: "x" },
        members: [
          { id: "m1", userId: "u9", role: "owner", displayName: "Other", claimedAt: null, user: { id: "u9", name: "Other", email: "x", image: null } },
          project.members[1],
        ],
      })
    )
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isOwner).toBe(false)
  })

  it("treats an owner-role member as owner when createdBy is stale", async () => {
    mockAuthFetch.mockResolvedValueOnce(ok({ ...project, createdBy: "u9", creator: { id: "u9", name: null, email: "x" } }))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isOwner).toBe(true)
  })

  it("redirects when loading fails", async () => {
    mockAuthFetch.mockResolvedValueOnce(fail({}))
    renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/projects"))
  })

  it("adds a member and reloads", async () => {
    mockAuthFetch.mockResolvedValueOnce(ok(project)).mockResolvedValueOnce(ok({})).mockResolvedValueOnce(ok(project))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    let error: string | null = "x"
    await act(async () => {
      error = await result.current.addMember("  小雨 ")
    })
    expect(error).toBeNull()
    expect(mockAuthFetch).toHaveBeenNthCalledWith(
      2,
      "/api/projects/p1/members",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ name: "小雨" }) })
    )
    expect(mockAuthFetch).toHaveBeenCalledTimes(3)
  })

  it("returns the add error", async () => {
    mockAuthFetch.mockResolvedValueOnce(ok(project)).mockResolvedValueOnce(fail({ error: "名稱重複" }))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    let error: string | null = null
    await act(async () => {
      error = await result.current.addMember("阿凱")
    })
    expect(error).toBe("名稱重複")
  })

  it("renames a placeholder member and reloads", async () => {
    mockAuthFetch.mockResolvedValueOnce(ok(project)).mockResolvedValueOnce(ok({})).mockResolvedValueOnce(ok(project))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    let error: string | null = "x"
    await act(async () => {
      error = await result.current.renameMember("m2", " 阿凱二 ")
    })
    expect(error).toBeNull()
    expect(mockAuthFetch).toHaveBeenNthCalledWith(
      2,
      "/api/projects/p1/members",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ memberId: "m2", name: "阿凱二" }),
      })
    )
    expect(mockAuthFetch).toHaveBeenCalledTimes(3)
  })

  it("returns the rename error", async () => {
    mockAuthFetch
      .mockResolvedValueOnce(ok(project))
      .mockResolvedValueOnce(fail({ error: "只能修改佔位旅伴的名稱" }))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    let error: string | null = null
    await act(async () => {
      error = await result.current.renameMember("m2", "阿凱二")
    })
    expect(error).toBe("只能修改佔位旅伴的名稱")
  })

  it("derives a member's paid and shared records from the project expenses", async () => {
    mockAuthFetch.mockResolvedValueOnce(ok(project))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.getMemberExpenseRecords("m2").paid).toHaveLength(1)
    expect(result.current.getMemberExpenseRecords("m2").shared).toHaveLength(1)
    expect(result.current.getMemberExpenseRecords("m1").paid).toHaveLength(0)
    expect(result.current.getMemberExpenseRecords("m1").shared).toHaveLength(1)
  })

  it("removes a member", async () => {
    mockAuthFetch.mockResolvedValueOnce(ok(project)).mockResolvedValueOnce(ok({})).mockResolvedValueOnce(ok(project))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    await act(async () => {
      await result.current.removeMember("m2")
    })
    expect(mockAuthFetch).toHaveBeenNthCalledWith(
      2,
      "/api/projects/p1/members",
      expect.objectContaining({ method: "DELETE", body: JSON.stringify({ memberId: "m2" }) })
    )
  })

  it("alerts how many batch removals failed", async () => {
    mockAuthFetch
      .mockResolvedValueOnce(ok(project))
      .mockResolvedValueOnce(ok({}))
      .mockResolvedValueOnce(fail({}))
      .mockResolvedValueOnce(ok(project))
    const { result } = renderHook(() => useProjectMembers("p1"))
    await waitFor(() => expect(result.current.loading).toBe(false))
    await act(async () => {
      await result.current.batchRemove(["m2", "m3"])
    })
    expect(window.alert).toHaveBeenCalledWith("1 位旅伴移除失敗")
  })
})
