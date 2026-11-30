"use client"

import { useState } from "react"
import { AlertTriangle, ChevronDown, X } from "lucide-react"
import { Sheet } from "@/components/v2/ui/sheet"
import { formatCurrency } from "@/lib/constants/currencies"
import type { MemberExpenseRecord, MemberExpenseRecords } from "@/lib/member-expenses"

export type { MemberExpenseRecord, MemberExpenseRecords } from "@/lib/member-expenses"

interface RemoveMemberSheetProps {
  open: boolean
  member: { id: string; displayName: string } | null
  /** Removal is creator-only; non-creators still see the sheet with an explanation. */
  canRemove?: boolean
  records: MemberExpenseRecords
  onOpenChange: (open: boolean) => void
  onConfirm: (memberId: string) => void
}

const monthDay = (iso: string): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return `${date.getMonth() + 1}/${date.getDate()}`
}

/**
 * Removal is only safe while the companion has no expense records. With
 * records we refuse instead of silently deleting (or rewriting) their share,
 * and list exactly which expenses are in the way.
 */
export function RemoveMemberSheet(props: RemoveMemberSheetProps) {
  if (!props.member) return null
  // Keyed on the member so the list always starts collapsed for a new target.
  return <RemoveMemberSheetContent key={props.member.id} {...props} member={props.member} />
}

function RemoveMemberSheetContent({
  open,
  member,
  canRemove = true,
  records,
  onOpenChange,
  onConfirm,
}: RemoveMemberSheetProps & { member: { id: string; displayName: string } }) {
  const [expanded, setExpanded] = useState(false)

  const paid = records.paid ?? []
  const shared = records.shared ?? []
  const permissionDenied = !canRemove
  const blocked = paid.length > 0 || shared.length > 0
  const cannotRemove = permissionDenied || blocked

  const parts: string[] = []
  if (paid.length > 0) parts.push(`${paid.length} 筆付款`)
  if (shared.length > 0) parts.push(`${shared.length} 筆分攤`)

  function renderRow(record: MemberExpenseRecord, group: "paid" | "shared") {
    return (
      <div key={`${group}-${record.id}`} className="flex items-center gap-2 rounded-v2-sm px-2 py-1.5">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-semibold text-v2-ink">
            {record.description?.trim() || "未命名支出"}
          </span>
          <span className="mt-0.5 block text-[11px] tabular-nums text-v2-ink-muted">
            {monthDay(record.expenseDate)} · {formatCurrency(record.amount, record.currency)}
          </span>
        </span>
      </div>
    )
  }

  return (
    <Sheet open={open} onClose={() => onOpenChange(false)} label={cannotRemove ? "無法移除旅伴" : "移除旅伴"}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 font-v2-serif text-[19px] font-bold leading-7 text-v2-ink">
            {permissionDenied
              ? "只有建立者可以刪除旅伴"
              : blocked
                ? "無法移除旅伴"
                : `移除「${member.displayName}」？`}
          </h2>
          <p className="m-0 mt-1 text-[12.5px] leading-5 text-v2-ink-muted">
            {permissionDenied
              ? "請聯絡旅程建立者協助移除這位旅伴。"
              : blocked
                ? "這位旅伴還有支出紀錄，移除會影響帳務與結算。"
                : "移除後，這位旅伴會從名單消失，此操作無法復原。"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="關閉"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-v2-ink-muted transition-colors duration-150 hover:bg-v2-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-lake motion-reduce:transition-none"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {permissionDenied ? (
        <>
          <div className="mt-4 flex gap-3 rounded-v2-sm border border-v2-line bg-v2-sand/60 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-v2-danger" strokeWidth={1.9} aria-hidden="true" />
            <p className="m-0 text-[12.5px] leading-5 text-v2-ink">
              「{member.displayName}」目前無法由你移除，只有旅程建立者可以操作。
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-v2-sm bg-v2-lake text-[14px] font-bold text-v2-on-lake transition-transform duration-150 ease-out hover:shadow-v2-lake-md active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-lake motion-reduce:transition-none"
          >
            知道了
          </button>
        </>
      ) : blocked ? (
        <>
          <div className="mt-4 flex gap-3 rounded-v2-sm border border-v2-line bg-v2-sand/60 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-v2-danger" strokeWidth={1.9} aria-hidden="true" />
            <p className="m-0 text-[12.5px] leading-5 text-v2-ink">
              「{member.displayName}」還有 <strong>{parts.join("、")}</strong>。請先到支出列表處理這些紀錄，再回來移除。
            </p>
          </div>

          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="blocking-expenses"
            onClick={() => setExpanded((value) => !value)}
            className="mt-3 flex w-full items-center justify-between rounded-v2-sm border border-v2-line bg-v2-surface px-3 py-2.5 text-[12.5px] font-bold text-v2-lake transition-colors duration-150 hover:bg-v2-lake-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-lake motion-reduce:transition-none"
          >
            <span>查看是哪幾筆支出</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform duration-150 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>

          {expanded && (
            <div
              id="blocking-expenses"
              className="mt-2 max-h-56 overflow-y-auto rounded-v2-sm border border-v2-line bg-v2-paper p-1.5"
            >
              {paid.length > 0 && (
                <section>
                  <p className="m-0 px-2 pb-1 pt-1 text-[11px] font-bold text-v2-ink-muted">
                    付款的支出 · {paid.length} 筆
                  </p>
                  {paid.map((record) => renderRow(record, "paid"))}
                </section>
              )}
              {shared.length > 0 && (
                <section className={paid.length > 0 ? "mt-1 border-t border-v2-line-soft pt-1" : ""}>
                  <p className="m-0 px-2 pb-1 pt-1 text-[11px] font-bold text-v2-ink-muted">
                    分攤的支出 · {shared.length} 筆
                  </p>
                  {shared.map((record) => renderRow(record, "shared"))}
                </section>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-v2-sm bg-v2-lake text-[14px] font-bold text-v2-on-lake transition-transform duration-150 ease-out hover:shadow-v2-lake-md active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-lake motion-reduce:transition-none"
          >
            知道了
          </button>
        </>
      ) : (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex h-12 flex-1 items-center justify-center rounded-v2-sm border border-v2-line bg-v2-surface text-[14px] font-bold text-v2-ink transition-colors duration-150 hover:bg-v2-sand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-lake motion-reduce:transition-none"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirm(member.id)}
            className="flex h-12 flex-1 items-center justify-center rounded-v2-sm bg-v2-danger text-[14px] font-bold text-v2-on-lake transition-transform duration-150 ease-out active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-danger motion-reduce:transition-none"
          >
            確定移除
          </button>
        </div>
      )}
    </Sheet>
  )
}
