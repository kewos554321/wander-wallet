import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react"
import { MembersV2View } from "@/components/v2/members/members-v2-view"
import type { MembersProject } from "@/lib/hooks/useProjectMembers"

vi.mock("next/font/google", () => ({
  Noto_Serif_TC: () => ({ variable: "font-var-serif" }),
  Noto_Sans_TC: () => ({ variable: "font-var-sans" }),
}))
vi.mock("@/components/auth/liff-provider", () => ({
  useLiff: () => ({ user: { id: "u1" } }),
  useAuthFetch: () => vi.fn(),
}))
vi.mock("@/components/v2/members/add-member-sheet", () => ({ AddMemberSheet: () => null }))
vi.mock("@/components/v2/project/invite-sheet-v2", () => ({ InviteSheetV2: () => null }))

const mockProjectMembers = vi.fn()
vi.mock("@/lib/hooks/useProjectMembers", () => ({ useProjectMembers: () => mockProjectMembers() }))

import { MembersV2 } from "@/components/v2/members/members-v2"

const project: MembersProject = {
  id: "p1",
  name: "東京",
  createdBy: "u1",
  creator: { id: "u1", name: "Emma", email: "emma@example.com" },
  joinMode: "both",
  members: [
    { id: "m1", userId: "u1", role: "owner", displayName: "Emma", claimedAt: null, user: { id: "u1", name: "Emma", email: "emma@example.com", image: null } },
    { id: "m2", userId: "u2", role: "member", displayName: "小美", claimedAt: null, user: { id: "u2", name: "小美", email: "meimei@example.com", image: null } },
    { id: "m3", userId: null, role: "member", displayName: "阿凱", claimedAt: null, user: null },
  ],
}

function renderView(overrides: Partial<Parameters<typeof MembersV2View>[0]> = {}) {
  const props: Parameters<typeof MembersV2View>[0] = {
    project,
    currentUserId: "u1",
    isOwner: true,
    removing: null,
    onInvite: vi.fn(),
    onAdd: vi.fn(),
    onRemove: vi.fn(),
    ...overrides,
  }
  render(<MembersV2View {...props} />)
  return props
}

describe("MembersV2View", () => {
  it("shows the heading, count, badges and emails", () => {
    renderView()
    expect(screen.getByText("旅伴列表")).toBeInTheDocument()
    expect(screen.getByText("旅伴組成 · 3 位旅伴")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /旅伴加入方式/ })).toHaveAttribute("href", "/projects/p1/settings")
    const me = screen.getByTestId("member-m1")
    expect(within(me).getByText("建立者")).toBeInTheDocument()
    expect(within(me).getByText("你")).toBeInTheDocument()
    expect(within(me).getByText("emma@example.com")).toBeInTheDocument()
    const kai = screen.getByTestId("member-m3")
    expect(within(kai).getByText("佔位旅伴")).toBeInTheDocument()
    expect(within(kai).getByText("尚未加入")).toBeInTheDocument()
  })

  it("uses the lake brand colour for the current user's avatar", () => {
    renderView()
    const me = screen.getByTestId("member-m1")
    const avatar = me.querySelector('[aria-hidden="true"]')
    expect(avatar).not.toBeNull()
    expect(avatar).toHaveClass("bg-v2-lake")
    expect(avatar).toHaveClass("text-v2-on-lake")
  })

  it("moves the join-method link into its own row outside the members card", () => {
    renderView()
    const link = screen.getByRole("link", { name: /旅伴加入方式/ })
    const card = screen.getByText("旅伴列表").closest("div.rounded-2xl")!
    expect(card.contains(link)).toBe(false)
  })

  it("shows the current join method and its description", () => {
    renderView()
    const link = screen.getByRole("link", { name: /旅伴加入方式/ })
    expect(within(link).getByText("以上兩者皆可")).toBeInTheDocument()
    expect(within(link).getByText("新旅伴可選擇建立新身份或取代佔位旅伴")).toBeInTheDocument()
  })

  it("reflects a different join mode", () => {
    renderView({ project: { ...project, joinMode: "claim_only" } })
    const link = screen.getByRole("link", { name: /旅伴加入方式/ })
    expect(within(link).getByText("僅取代佔位旅伴")).toBeInTheDocument()
  })

  it("renders the labelled share and add buttons", () => {
    renderView()
    expect(screen.getByRole("button", { name: "邀請旅伴" })).toHaveTextContent("分享")
    expect(screen.getByRole("button", { name: "手動新增旅伴" })).toHaveTextContent("增加旅伴")
  })

  it("lets the owner remove others but not themselves", () => {
    const props = renderView()
    expect(within(screen.getByTestId("member-m1")).queryByRole("button", { name: /移除/ })).not.toBeInTheDocument()
    fireEvent.click(within(screen.getByTestId("member-m2")).getByRole("button", { name: "移除小美" }))
    expect(props.onRemove).toHaveBeenCalledWith("m2")
  })

  it("shows remove for non-owners on everyone but themselves", () => {
    renderView({ isOwner: false, currentUserId: "u2" })
    expect(within(screen.getByTestId("member-m1")).getByRole("button", { name: "移除Emma" })).toBeInTheDocument()
    expect(within(screen.getByTestId("member-m3")).getByRole("button", { name: "移除阿凱" })).toBeInTheDocument()
    expect(within(screen.getByTestId("member-m2")).queryByRole("button", { name: /^移除/ })).not.toBeInTheDocument()
  })

  it("wires invite and add", () => {
    const props = renderView()
    fireEvent.click(screen.getByRole("button", { name: "邀請旅伴" }))
    fireEvent.click(screen.getByRole("button", { name: "手動新增旅伴" }))
    expect(props.onInvite).toHaveBeenCalled()
    expect(props.onAdd).toHaveBeenCalled()
  })

  it("renders member images, initials and the placeholder style", () => {
    const withImage = {
      ...project,
      members: [
        { ...project.members[0], user: { ...project.members[0].user!, image: "https://cdn.example/emma.jpg" } },
        { ...project.members[1], user: { ...project.members[1].user!, image: "avatar:cat:red" } },
        project.members[2],
      ],
    }
    renderView({ project: withImage })
    const emma = screen.getByTestId("member-m1")
    expect(emma.querySelector('img[src="https://cdn.example/emma.jpg"]')).toBeInTheDocument()
    const mei = screen.getByTestId("member-m2")
    expect(within(mei).getByText("小", { exact: true })).toBeInTheDocument()
    expect(mei.querySelector("svg.lucide-cat")).toBeNull()
    const kai = screen.getByTestId("member-m3")
    expect(within(kai).getByTestId("placeholder-avatar")).toBeInTheDocument()
    expect(within(kai).getByText("阿")).toBeInTheDocument()
  })
})

const emptyRecords = { paid: [], shared: [] }

function hookState(overrides: Record<string, unknown> = {}) {
  return {
    project,
    loading: false,
    isOwner: true,
    currentUserId: "u1",
    removing: null,
    refetch: vi.fn(),
    addMember: vi.fn(),
    renameMember: vi.fn().mockResolvedValue(null),
    removeMember: vi.fn().mockResolvedValue(true),
    batchRemove: vi.fn(),
    getMemberExpenseRecords: vi.fn(() => emptyRecords),
    ...overrides,
  }
}

describe("MembersV2 container", () => {
  beforeEach(() => {
    mockProjectMembers.mockReset()
  })

  it("shows a back link when the project is not found", () => {
    mockProjectMembers.mockReturnValue(hookState({ project: null, isOwner: false }))
    render(<MembersV2 projectId="p1" />)
    expect(screen.getByText("旅伴")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "返回" })).toHaveAttribute("href", "/projects/p1")
    expect(screen.getByText("旅程不存在")).toBeInTheDocument()
  })

  it("shows a back link while loading", () => {
    mockProjectMembers.mockReturnValue(hookState({ project: null, loading: true, isOwner: false }))
    render(<MembersV2 projectId="p1" />)
    expect(screen.getByRole("link", { name: "返回" })).toHaveAttribute("href", "/projects/p1")
    expect(screen.getByTestId("v2-members-skeleton")).toBeInTheDocument()
  })

  it("renders the member list", () => {
    mockProjectMembers.mockReturnValue(hookState())
    render(<MembersV2 projectId="p1" />)
    expect(screen.getByText("旅伴組成 · 3 位旅伴")).toBeInTheDocument()
  })

  it("opens the invite and add dialogs", () => {
    mockProjectMembers.mockReturnValue(hookState())
    render(<MembersV2 projectId="p1" />)
    fireEvent.click(screen.getByRole("button", { name: "邀請旅伴" }))
    fireEvent.click(screen.getByRole("button", { name: "手動新增旅伴" }))
    expect(screen.getByTestId("member-m1")).toBeInTheDocument()
  })

  it("removes a member after confirming in the sheet", async () => {
    const removeMember = vi.fn().mockResolvedValue(true)
    mockProjectMembers.mockReturnValue(hookState({ removeMember }))
    render(<MembersV2 projectId="p1" />)

    fireEvent.click(within(screen.getByTestId("member-m2")).getByRole("button", { name: "移除小美" }))
    expect(screen.getByRole("dialog", { name: "移除旅伴" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "確定移除" }))

    await waitFor(() => expect(removeMember).toHaveBeenCalledWith("m2"))
  })

  it("skips removal when the sheet is cancelled", () => {
    const removeMember = vi.fn().mockResolvedValue(true)
    mockProjectMembers.mockReturnValue(hookState({ removeMember }))
    render(<MembersV2 projectId="p1" />)

    fireEvent.click(within(screen.getByTestId("member-m2")).getByRole("button", { name: "移除小美" }))
    fireEvent.click(screen.getByRole("button", { name: "取消" }))

    expect(removeMember).not.toHaveBeenCalled()
  })

  it("tells non-owners that only the creator can remove a member", () => {
    const removeMember = vi.fn().mockResolvedValue(true)
    mockProjectMembers.mockReturnValue(hookState({ isOwner: false, currentUserId: "u2", removeMember }))
    render(<MembersV2 projectId="p1" />)

    fireEvent.click(within(screen.getByTestId("member-m3")).getByRole("button", { name: "移除阿凱" }))
    expect(screen.getByRole("dialog", { name: "無法移除旅伴" })).toBeInTheDocument()
    expect(screen.getByText("只有建立者可以刪除旅伴")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "確定移除" })).not.toBeInTheDocument()
    expect(removeMember).not.toHaveBeenCalled()
  })

  it("blocks removal and lists the records when the member has expenses", () => {
    const records = {
      paid: [{ id: "e1", description: "晚餐 · 拉麵", amount: 1280, currency: "JPY", expenseDate: "2026-10-08" }],
      shared: [],
    }
    mockProjectMembers.mockReturnValue(hookState({ getMemberExpenseRecords: vi.fn(() => records) }))
    render(<MembersV2 projectId="p1" />)

    fireEvent.click(within(screen.getByTestId("member-m2")).getByRole("button", { name: "移除小美" }))
    expect(screen.getByRole("dialog", { name: "無法移除旅伴" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "確定移除" })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "查看是哪幾筆支出" }))
    expect(screen.getByText("晚餐 · 拉麵")).toBeInTheDocument()
  })

  it("renames a placeholder member", async () => {
    const renameMember = vi.fn().mockResolvedValue(null)
    mockProjectMembers.mockReturnValue(hookState({ renameMember }))
    render(<MembersV2 projectId="p1" />)

    fireEvent.click(within(screen.getByTestId("member-m3")).getByRole("button", { name: "改名阿凱" }))
    expect(screen.getByRole("dialog", { name: "修改旅伴名稱" })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("名稱"), { target: { value: "阿凱二" } })
    fireEvent.click(screen.getByRole("button", { name: "儲存" }))

    await waitFor(() => expect(renameMember).toHaveBeenCalledWith("m3", "阿凱二"))
  })
})
