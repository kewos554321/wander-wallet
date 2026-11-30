import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { MembersV2View } from "@/components/v2/members/members-v2-view"
import { RenameMemberSheet } from "@/components/v2/members/rename-member-sheet"
import { RemoveMemberSheet } from "@/components/v2/members/remove-member-sheet"
import type { MembersProject } from "@/lib/hooks/useProjectMembers"

vi.mock("next/font/google", () => ({
  Noto_Serif_TC: () => ({ variable: "font-var-serif" }),
  Noto_Sans_TC: () => ({ variable: "font-var-sans" }),
}))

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

describe("MembersV2View rename", () => {
  it("shows a rename action for a placeholder member", () => {
    const props = renderView({ onRename: vi.fn() })
    const kai = screen.getByTestId("member-m3")
    fireEvent.click(screen.getByRole("button", { name: "改名阿凱" }))
    expect(props.onRename).toHaveBeenCalledWith("m3")
    expect(kai).toBeInTheDocument()
  })

  it("does not let you rename a member who has joined", () => {
    renderView({ onRename: vi.fn() })
    expect(screen.queryByRole("button", { name: "改名小美" })).not.toBeInTheDocument()
  })

  it("shows rename to any member of the trip", () => {
    renderView({ isOwner: false, currentUserId: "u2", onRename: vi.fn() })
    expect(screen.getByRole("button", { name: "改名阿凱" })).toBeInTheDocument()
  })

  it("hides rename when no handler is wired", () => {
    renderView()
    expect(screen.queryByRole("button", { name: /^改名/ })).not.toBeInTheDocument()
  })
})

describe("RenameMemberSheet", () => {
  const member = { id: "m3", displayName: "阿凱" }

  it("submits the new name and closes", async () => {
    const onRename = vi.fn().mockReturnValue(null)
    const onOpenChange = vi.fn()
    render(<RenameMemberSheet open member={member} onOpenChange={onOpenChange} onRename={onRename} />)

    const input = screen.getByLabelText("名稱")
    expect(input).toHaveValue("阿凱")
    fireEvent.change(input, { target: { value: "阿凱二" } })
    fireEvent.click(screen.getByRole("button", { name: "儲存" }))

    await waitFor(() => expect(onRename).toHaveBeenCalledWith("m3", "阿凱二"))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("surfaces an error without closing", async () => {
    const onOpenChange = vi.fn()
    render(
      <RenameMemberSheet open member={member} onOpenChange={onOpenChange} onRename={() => "名稱重複"} />
    )

    fireEvent.change(screen.getByLabelText("名稱"), { target: { value: "阿明" } })
    fireEvent.click(screen.getByRole("button", { name: "儲存" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("名稱重複")
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })

  it("does not submit a blank name", () => {
    const onRename = vi.fn().mockReturnValue(null)
    render(<RenameMemberSheet open member={member} onOpenChange={vi.fn()} onRename={onRename} />)

    fireEvent.change(screen.getByLabelText("名稱"), { target: { value: "   " } })
    expect(screen.getByRole("button", { name: "儲存" })).toBeDisabled()
  })
})

describe("RemoveMemberSheet", () => {
  const member = { id: "m3", displayName: "阿凱" }
  const record = (id: string, description: string) => ({
    id,
    description,
    amount: 800,
    currency: "JPY",
    expenseDate: "2026-10-08",
  })
  const emptyRecords = { paid: [], shared: [] }

  it("blocks removal and keeps the expense list collapsed by default", () => {
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <RemoveMemberSheet
        open
        member={member}
        records={{
          paid: [record("e2", "地鐵一日券"), record("e7", "咖啡")],
          shared: [record("e2", "地鐵一日券"), record("e4", "藥妝採買"), record("e5", "拉麵午餐")],
        }}
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />
    )

    expect(screen.getByRole("dialog", { name: "無法移除旅伴" })).toBeInTheDocument()
    expect(screen.getByText(/2 筆付款/)).toBeInTheDocument()
    expect(screen.getByText(/3 筆分攤/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "確定移除" })).not.toBeInTheDocument()

    const toggle = screen.getByRole("button", { name: "查看是哪幾筆支出" })
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByText("藥妝採買")).not.toBeInTheDocument()

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("藥妝採買")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "知道了" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("lists the blocking expenses as read-only details", () => {
    render(
      <RemoveMemberSheet
        open
        member={member}
        records={{ paid: [record("e2", "地鐵一日券")], shared: [record("e4", "藥妝採買")] }}
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "查看是哪幾筆支出" }))
    expect(screen.getByText("地鐵一日券")).toBeInTheDocument()
    expect(screen.getByText("藥妝採買")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^調整/ })).not.toBeInTheDocument()
    expect(screen.queryAllByRole("link")).toHaveLength(0)
  })

  it("explains that only the creator can remove a member", () => {
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <RemoveMemberSheet
        open
        member={member}
        canRemove={false}
        records={emptyRecords}
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />
    )

    expect(screen.getByRole("dialog", { name: "無法移除旅伴" })).toBeInTheDocument()
    expect(screen.getByText("只有建立者可以刪除旅伴")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "確定移除" })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "知道了" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("confirms removal when the member has no expense records", () => {
    const onConfirm = vi.fn()
    render(
      <RemoveMemberSheet
        open
        member={member}
        records={emptyRecords}
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />
    )

    expect(screen.getByRole("dialog", { name: "移除旅伴" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "確定移除" }))
    expect(onConfirm).toHaveBeenCalledWith("m3")
  })
})
