import Link from "next/link"
import { ChevronRight, Pencil, Settings2, Share2, UserMinus, UserPlus } from "lucide-react"
import type { MembersProject } from "@/lib/hooks/useProjectMembers"
import { JOIN_MODE_OPTIONS } from "@/lib/hooks/use-project-form"
import { V2TopBar } from "@/components/v2/layout/v2-top-bar"
import { V2Avatar, avatarSeed } from "@/components/v2/ui/v2-avatar"

export interface MembersV2ViewProps {
  project: MembersProject
  currentUserId: string | null
  isOwner: boolean
  removing: string | null
  onInvite: () => void
  onAdd: () => void
  onRemove: (memberId: string) => void
  /** Rename is only offered for placeholder companions (not claimed accounts). */
  onRename?: (memberId: string) => void
  /** Override for the demo area, which is not under /projects. */
  backHref?: string
  settingsHref?: string
}

const pillButton =
  "inline-flex h-8 items-center gap-[5px] rounded-v2-sm border border-v2-lake-edge bg-v2-lake-soft px-2.5 text-xs font-semibold text-v2-lake"
const badge = "rounded-full px-[7px] text-xs font-bold"

export function MembersV2View(props: MembersV2ViewProps) {
  const { project } = props
  const joinModeOption = JOIN_MODE_OPTIONS.find((option) => option.value === project.joinMode) ?? JOIN_MODE_OPTIONS[0]

  return (
    <>
      <V2TopBar
        title="旅伴"
        backHref={props.backHref ?? `/projects/${project.id}`}
        titleClassName="text-[17px] font-semibold"
      />
      <div className="mx-4 mb-4 mt-3.5 rounded-2xl border border-v2-line bg-v2-surface p-4">
        <div className="mb-1 flex items-center justify-between">
          <p className="m-0 text-[13px] font-bold text-v2-lake">旅伴列表</p>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="邀請旅伴" title="邀請旅伴" onClick={props.onInvite} className={pillButton}>
              <Share2 className="h-[15px] w-[15px]" strokeWidth={1.8} aria-hidden="true" />
              分享
            </button>
            <button type="button" aria-label="手動新增旅伴" title="手動新增" onClick={props.onAdd} className={pillButton}>
              <UserPlus className="h-[15px] w-[15px]" strokeWidth={1.8} aria-hidden="true" />
              增加旅伴
            </button>
          </div>
        </div>
        <div className="mb-3">
          <span className="text-xs text-v2-ink-muted">旅伴組成 · {project.members.length} 位旅伴</span>
        </div>

        {project.members.map((member, i) => {
          const isMe = member.user?.id === props.currentUserId
          const isCreator = member.role === "owner"
          const isPlaceholder = !member.userId
          // Everyone who can see the trip can manage companions; the API still
          // restricts removal to the creator, and the sheet explains that.
          const canManage = !isMe
          return (
            <div
              key={member.id}
              data-testid={`member-${member.id}`}
              className={`flex items-center gap-3 ${i < project.members.length - 1 ? "border-b border-v2-line-soft py-3.5" : "pt-3.5"}`}
            >
              <V2Avatar
                image={member.user?.image ?? null}
                name={member.displayName}
                seed={avatarSeed(member.userId, member.id)}
                variant={isMe ? "brand" : undefined}
                placeholder={isPlaceholder}
                className="h-11 w-11 shrink-0 rounded-full"
                fallbackClassName="text-sm font-bold"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[13px] font-bold">{member.displayName}</span>
                  {isCreator && <span className={`${badge} bg-v2-lake-soft py-0.5 text-v2-lake`}>建立者</span>}
                  {isMe && <span className={`${badge} border border-v2-lake-border bg-v2-surface py-px text-v2-lake`}>你</span>}
                  {isPlaceholder && <span className={`${badge} bg-v2-sand py-0.5 text-v2-ink-muted`}>佔位旅伴</span>}
                </span>
                <span className={`mt-0.5 block text-xs ${isPlaceholder ? "text-v2-ink-muted" : "text-v2-ink-muted"}`}>
                  {isPlaceholder ? "尚未加入" : member.user?.email}
                </span>
              </span>
              {canManage && (
                <span className="flex shrink-0 items-center gap-1">
                  {isPlaceholder && props.onRename && (
                    <button
                      type="button"
                      aria-label={`改名${member.displayName}`}
                      title="改名"
                      onClick={() => props.onRename!(member.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-v2-sm text-v2-ink-muted"
                    >
                      <Pencil className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`移除${member.displayName}`}
                    title={props.isOwner ? "移除" : "移除（需建立者權限）"}
                    disabled={props.removing === member.id}
                    onClick={() => props.onRemove(member.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-v2-sm text-v2-danger disabled:opacity-40"
                  >
                    <UserMinus className="h-4 w-4" strokeWidth={1.7} />
                  </button>
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div className="mx-4 mb-4 rounded-2xl border border-v2-line bg-v2-surface">
        <Link
          href={props.settingsHref ?? `/projects/${project.id}/settings`}
          aria-label={`旅伴加入方式，目前為${joinModeOption.label}，前往旅程設定修改`}
          className="flex items-center gap-3 px-4 py-3.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-v2-lake-soft text-v2-lake" aria-hidden="true">
            <Settings2 className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold">旅伴加入方式</span>
              <span className="shrink-0 rounded-full bg-v2-lake-soft px-2 py-0.5 text-[11px] font-bold text-v2-lake">
                {joinModeOption.label}
              </span>
            </span>
            <span className="mt-0.5 block text-xs text-v2-ink-muted">{joinModeOption.description}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-v2-ink-muted" aria-hidden="true" />
        </Link>
      </div>
    </>
  )
}
