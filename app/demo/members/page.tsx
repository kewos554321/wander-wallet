"use client"

import { useState } from "react"
import { MembersV2View } from "@/components/v2/members/members-v2-view"
import { AddMemberSheet } from "@/components/v2/members/add-member-sheet"
import { RenameMemberSheet } from "@/components/v2/members/rename-member-sheet"
import {
  RemoveMemberSheet,
  type MemberExpenseRecords,
} from "@/components/v2/members/remove-member-sheet"
import type { ManagedMember, MembersProject } from "@/lib/hooks/useProjectMembers"
import { DEMO_MEMBERS_PROJECT, DEMO_MEMBER_EXPENSE_RECORDS } from "@/app/demo/_data/fixtures"

// Real member-management view backed by local state: renames and the
// expense-guarded removal work end to end, but nothing is persisted.
export default function MembersDemoPage() {
  const [project, setProject] = useState<MembersProject>(DEMO_MEMBERS_PROJECT)
  const [records, setRecords] = useState<Record<string, MemberExpenseRecords>>(DEMO_MEMBER_EXPENSE_RECORDS)
  const [showAdd, setShowAdd] = useState(false)
  const [renameTarget, setRenameTarget] = useState<ManagedMember | null>(null)
  const [removeTarget, setRemoveTarget] = useState<ManagedMember | null>(null)

  function addMember(name: string): Promise<string | null> {
    const trimmed = name.trim()
    if (!trimmed) return Promise.resolve(null)
    const id = `demo-${Date.now()}`
    setProject((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        { id, userId: null, role: "member", displayName: trimmed, claimedAt: null, user: null },
      ],
    }))
    setRecords((prev) => ({ ...prev, [id]: { paid: [], shared: [] } }))
    return Promise.resolve(null)
  }

  function renameMember(memberId: string, name: string): string | null {
    const trimmed = name.trim()
    if (!trimmed) return "名稱不能為空"
    setProject((prev) => ({
      ...prev,
      members: prev.members.map((member) =>
        member.id === memberId ? { ...member, displayName: trimmed } : member
      ),
    }))
    return null
  }

  function removeMember(memberId: string) {
    setProject((prev) => ({ ...prev, members: prev.members.filter((member) => member.id !== memberId) }))
    setRemoveTarget(null)
  }

  const recordsFor = (member: ManagedMember | null): MemberExpenseRecords =>
    (member && records[member.id]) || { paid: [], shared: [] }

  return (
    <div className="mx-auto max-w-md">
      <MembersV2View
        project={project}
        currentUserId="u-me"
        isOwner
        removing={null}
        onInvite={() => alert("（demo）分享邀請連結")}
        onAdd={() => setShowAdd(true)}
        onRemove={(memberId) => setRemoveTarget(project.members.find((member) => member.id === memberId) ?? null)}
        onRename={(memberId) => setRenameTarget(project.members.find((member) => member.id === memberId) ?? null)}
        backHref="/demo"
        settingsHref="/demo/project-settings"
      />
      <AddMemberSheet open={showAdd} onOpenChange={setShowAdd} onAdd={addMember} />
      <RenameMemberSheet
        open={!!renameTarget}
        member={renameTarget}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null)
        }}
        onRename={renameMember}
      />
      <RemoveMemberSheet
        open={!!removeTarget}
        member={removeTarget}
        records={recordsFor(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null)
        }}
        onConfirm={removeMember}
      />
      <p className="mx-4 mb-6 mt-3 text-[11.5px] leading-5 text-v2-ink-subtle">
        Demo 說明：佔位旅伴可以改名；沒有支出紀錄時可以移除，有支出紀錄時會被擋下並列出是哪幾筆。所有操作只存在此頁面，不會寫入資料。
      </p>
    </div>
  )
}
