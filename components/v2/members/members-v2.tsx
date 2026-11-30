"use client"

import { useState, type ReactNode } from "react"
import { AddMemberSheet } from "@/components/v2/members/add-member-sheet"
import { RemoveMemberSheet } from "@/components/v2/members/remove-member-sheet"
import { RenameMemberSheet } from "@/components/v2/members/rename-member-sheet"
import { InviteSheetV2 } from "@/components/v2/project/invite-sheet-v2"
import { V2TopBar } from "@/components/v2/layout/v2-top-bar"
import type { ManagedMember } from "@/lib/hooks/useProjectMembers"
import { useProjectMembers } from "@/lib/hooks/useProjectMembers"
import { MembersV2View } from "./members-v2-view"

const NO_RECORDS = { paid: [], shared: [] }

export function MembersV2({ projectId }: { projectId: string }) {
  const m = useProjectMembers(projectId)
  const [showInvite, setShowInvite] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [renameTarget, setRenameTarget] = useState<ManagedMember | null>(null)
  const [removeTarget, setRemoveTarget] = useState<ManagedMember | null>(null)

  function findMember(memberId: string) {
    return m.project?.members.find((member) => member.id === memberId) ?? null
  }

  async function confirmRemove(memberId: string) {
    const removed = await m.removeMember(memberId)
    if (removed) setRemoveTarget(null)
  }

  let content: ReactNode
  if (m.loading) {
    content = (
      <>
        <V2TopBar title="旅伴" backHref={`/projects/${projectId}`} titleClassName="text-[17px] font-semibold" />
        <div data-testid="v2-members-skeleton" className="space-y-3 p-4">
          <div className="h-64 animate-pulse rounded-2xl bg-v2-sand" />
        </div>
      </>
    )
  } else if (!m.project) {
    content = (
      <>
        <V2TopBar title="旅伴" backHref={`/projects/${projectId}`} titleClassName="text-[17px] font-semibold" />
        <p className="py-8 text-center text-v2-ink-muted">旅程不存在</p>
      </>
    )
  } else {
    content = (
      <>
        <MembersV2View
          project={m.project}
          currentUserId={m.currentUserId}
          isOwner={m.isOwner}
          removing={m.removing}
          onInvite={() => setShowInvite(true)}
          onAdd={() => setShowAdd(true)}
          onRemove={(memberId) => setRemoveTarget(findMember(memberId))}
          onRename={(memberId) => setRenameTarget(findMember(memberId))}
        />
        <InviteSheetV2 open={showInvite} onOpenChange={setShowInvite} projectId={m.project.id} projectName={m.project.name} />
        <AddMemberSheet open={showAdd} onOpenChange={setShowAdd} onAdd={m.addMember} />
        <RenameMemberSheet
          open={!!renameTarget}
          member={renameTarget}
          onOpenChange={(open) => {
            if (!open) setRenameTarget(null)
          }}
          onRename={m.renameMember}
        />
        <RemoveMemberSheet
          open={!!removeTarget}
          member={removeTarget}
          canRemove={m.isOwner}
          records={removeTarget ? m.getMemberExpenseRecords(removeTarget.id) : NO_RECORDS}
          onOpenChange={(open) => {
            if (!open) setRemoveTarget(null)
          }}
          onConfirm={confirmRemove}
        />
      </>
    )
  }

  return <div className="mx-auto max-w-md">{content}</div>
}
