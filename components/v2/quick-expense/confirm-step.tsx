"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, RotateCcw, Send, Trash2, X } from "lucide-react"
import { CurrencyToggle } from "@/components/v2/expense-form/currency-toggle"
import { FormErrorBar } from "@/components/v2/expense-form/form-error-bar"
import { NotifyLineToggle } from "@/components/v2/expense-form/notify-line-toggle"
import type { CategorizeDescription } from "@/components/v2/expense-form/use-category-classifier"
import { FlowHeader } from "@/components/v2/layout/flow-header"
import { formatCurrency } from "@/lib/constants/currencies"
import { DESCRIPTION_REQUIRED } from "@/lib/constants/expenses"
import type { PreviewRateInfo } from "@/lib/currency-conversion"
import { createDraftActions, deriveExpenseDraft, type DraftMember, type DraftState } from "@/lib/expense-draft"
import { expenseFormIssues } from "@/components/v2/expense-form/split-guardrails"
import { useMeasuredHeight } from "@/lib/hooks/useMeasuredHeight"
import type { RecentRate } from "@/lib/recent-rates"
import { itemTotals, type QuickItem } from "@/lib/quick-expense/draft"
import { QuickItemCard } from "./quick-item-card"

const SWIPE_THRESHOLD = 50
// Movement below this many pixels on both axes stays ambiguous; past it we lock
// the gesture to an axis so a vertical scroll never switches cards.
const AXIS_SLOP = 10

export function ConfirmStep({ items, members, index, onIndexChange, onItemChange, onRemoveItem, onReinput, onSubmit, onClose, canNotifyLine, notifyLine, onNotifyLineChange, error, projectCurrency, previewRateInfo, rateContext, recentRates, categorize }: {
  items: QuickItem[]
  members: DraftMember[]
  index: number
  onIndexChange: (i: number) => void
  onItemChange: (index: number, updater: (state: DraftState) => DraftState) => void
  onRemoveItem: (index: number) => void
  onReinput: () => void
  onSubmit: (notifyLine: boolean) => void
  onClose: () => void
  canNotifyLine: boolean
  notifyLine: boolean
  onNotifyLineChange: (notifyLine: boolean) => void
  error: string | null
  projectCurrency?: string
  previewRateInfo?: (currency: string) => PreviewRateInfo
  rateContext?: (currency: string) => { liveRate: number | null; liveTimestamp: number | null }
  recentRates?: (currency: string) => RecentRate[]
  /** Best-effort classifier for an item whose AI result had no category. */
  categorize?: CategorizeDescription
}) {
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const axis = useRef<"x" | "y" | null>(null)
  const [dragX, setDragX] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  const { ref: footerRef, height: footerHeight } = useMeasuredHeight<HTMLDivElement>()
  const previousFooterHeight = useRef(footerHeight)

  // When the fixed footer grows (an error appears, the LINE toggle loads, the
  // currency switch shows), it covers the bottom of the card until the user
  // scrolls again. If they were already at the bottom, follow the new height.
  useEffect(() => {
    const previous = previousFooterHeight.current
    previousFooterHeight.current = footerHeight
    const delta = footerHeight - previous
    if (delta <= 0) return
    const form = formRef.current
    if (!form) return
    let scroller = form.parentElement
    while (scroller) {
      const style = getComputedStyle(scroller)
      if ((style.overflowY === "auto" || style.overflowY === "scroll") && scroller.scrollHeight > scroller.clientHeight) break
      scroller = scroller.parentElement
    }
    if (!scroller) return
    const distanceFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
    if (distanceFromBottom <= delta + 8) scroller.scrollTop = scroller.scrollHeight
  }, [footerHeight])
  const current = items[index]
  const go = (i: number) => i >= 0 && i < items.length && onIndexChange(i)
  const isFirst = index === 0
  const isLast = index === items.length - 1
  const remove = () => {
    onRemoveItem(index)
    if (index > 0 && index >= items.length - 1) onIndexChange(index - 1)
  }
  const changeItem = useCallback(
    (updater: (state: DraftState) => DraftState) => onItemChange(index, updater),
    [index, onItemChange],
  )
  const [showSettlement, setShowSettlement] = useState(false)
  const currentDraft = useMemo(() => {
    if (!current) return null
    const derived = deriveExpenseDraft({
      state: current,
      members,
      projectCurrency: projectCurrency ?? current.currency,
      participantOrder: members.map((m) => m.id),
      previewRateInfo,
    })
    const issues = expenseFormIssues(
      { state: current, actions: createDraftActions(() => {}, members), derived },
      members,
    )
    return { derived, issues }
  }, [current, members, projectCurrency, previewRateInfo])
  const canConvert =
    projectCurrency != null && currentDraft?.derived.rate != null && current?.currency !== projectCurrency
  const displayCurrency = canConvert && showSettlement ? projectCurrency! : current?.currency
  const descMissing = currentDraft?.issues.descMissing ?? false
  const footerError =
    currentDraft?.issues.blockingError ??
    (descMissing ? DESCRIPTION_REQUIRED : null) ??
    error
  const submitDisabled = !currentDraft || descMissing || currentDraft.issues.blockingError != null
  const totals = itemTotals(items).map((t) => formatCurrency(t.total, t.currency)).join(" · ")

  const startSwipe = (e: React.TouchEvent) => {
    const t = e.touches[0]
    touchStart.current = { x: t.clientX, y: t.clientY ?? 0 }
    axis.current = null
  }
  const moveSwipe = (e: React.TouchEvent) => {
    const start = touchStart.current
    if (!start) return
    const t = e.touches[0]
    const dx = t.clientX - start.x
    const dy = (t.clientY ?? 0) - start.y
    if (axis.current === null) {
      if (Math.abs(dx) < AXIS_SLOP && Math.abs(dy) < AXIS_SLOP) return
      axis.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
    }
    if (axis.current === "x") setDragX(dx)
  }
  const endSwipe = (e: React.TouchEvent) => {
    const start = touchStart.current
    const locked = axis.current
    touchStart.current = null
    axis.current = null
    setDragX(0)
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = (t.clientY ?? 0) - start.y
    // A vertical gesture, or one that isn't clearly horizontal, is a scroll —
    // never switch cards on it.
    if (locked === "y") return
    if (Math.abs(dx) <= Math.abs(dy)) return
    if (dx <= -SWIPE_THRESHOLD) go(index + 1)
    else if (dx >= SWIPE_THRESHOLD) go(index - 1)
  }

  if (!current) return null
  return (
    <form
      ref={formRef}
      className="flex min-h-full flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        if (submitDisabled) return
        onSubmit(canNotifyLine && notifyLine)
      }}
    >
      <FlowHeader
        title="AI 辨識結果"
        leading={
          <button
            type="button"
            aria-label="關閉"
            onClick={onClose}
            className="relative flex h-[34px] w-[34px] items-center justify-center rounded-full border border-v2-line bg-v2-surface text-v2-ink after:absolute after:-inset-[5px] after:content-[''] transition-transform duration-150 ease-out active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-lake motion-reduce:transition-none"
          >
            <X className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>
        }
      />

      <div
        className="flex-1"
        style={{ touchAction: "pan-y" }}
        onTouchStart={startSwipe}
        onTouchMove={moveSwipe}
        onTouchEnd={endSwipe}
      >
      <div className="mx-4 mt-5 flex items-center justify-between">
        <p className="m-0 text-[13px] font-bold">支出明細</p>
        <span className="text-xs tabular-nums text-v2-ink-muted">{`${index + 1} / ${items.length}`}</span>
      </div>

      <div className="mx-4 mt-2 flex items-center justify-center gap-2.5">
        <button
          type="button"
          aria-label="上一筆"
          disabled={isFirst}
          onClick={() => go(index - 1)}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-v2-line text-v2-ink-muted disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="flex items-center gap-1.5">
          {items.map((it, i) => (
            <button
              key={it.id}
              type="button"
              aria-label={`第 ${i + 1} 筆`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => onIndexChange(i)}
              className={`h-2 rounded-full ${i === index ? "w-6 bg-v2-lake" : "w-2 bg-v2-line"}`}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label="下一筆"
          disabled={isLast}
          onClick={() => go(index + 1)}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-v2-line text-v2-ink-muted disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mx-4 mt-3 flex justify-end">
        <button type="button" onClick={remove} className="flex h-7 items-center gap-1 rounded-full bg-v2-coral-soft px-3 text-xs font-bold text-v2-danger">
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          刪除此筆
        </button>
      </div>

      <p className="mx-4 mt-1 text-center text-[11px] text-v2-ink-muted">{`← 左右滑動切換這一批的 ${items.length} 筆支出 →`}</p>

      <div
        className="mt-2"
        style={{ transform: dragX ? `translateX(${dragX}px)` : undefined, transition: dragX ? "none" : "transform 200ms ease" }}
      >
        <QuickItemCard
          key={current.id}
          item={current}
          members={members}
          onChange={changeItem}
          projectCurrency={projectCurrency}
          displayCurrency={displayCurrency}
          previewRateInfo={previewRateInfo}
          rateContext={rateContext}
          recentRates={recentRates}
          categorize={categorize}
        />
      </div>
      {/* Reserve room for the fixed action bar below. Measure it instead of
          guessing: the bar grows when the LINE toggle, an error, the currency
          switch and the totals card stack up. */}
      <div style={{ height: footerHeight || 240 }} aria-hidden="true" />
      </div>

      <div ref={footerRef} className="fixed inset-x-0 bottom-0 z-40 border-t border-v2-line bg-v2-surface px-4 py-3.5">
        <div className="mx-auto max-w-md">
          {canNotifyLine && (
            <NotifyLineToggle
              checked={notifyLine}
              onChange={onNotifyLineChange}
              description="新增後自動發送通知到群組"
              className="mb-2.5"
            />
          )}
          {footerError && <FormErrorBar message={footerError} />}
          {canConvert && (
            <div className="mb-2.5 flex items-center justify-between text-[12px] font-bold text-v2-ink-muted">
              <span>顯示幣別</span>
              <CurrencyToggle
                currency={current.currency}
                projectCurrency={projectCurrency!}
                displayCurrency={displayCurrency ?? current.currency}
                onChange={(code) => setShowSettlement(code === projectCurrency)}
              />
            </div>
          )}
          <div className="mb-2.5 flex items-center justify-between rounded-v2-md bg-v2-lake-soft px-4 py-3">
            <span className="text-xs font-semibold text-v2-lake">{`共 ${items.length} 筆`}</span>
            <span className="font-v2-serif text-[17px] font-bold text-v2-lake">{totals}</span>
          </div>
          <div className="flex gap-2.5">
            <button type="button" onClick={onReinput} className="flex flex-1 items-center justify-center gap-1.5 rounded-v2-md border-[1.5px] border-v2-line bg-v2-surface py-[13px] text-[13px] font-bold">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              重新輸入
            </button>
            <button type="submit" disabled={submitDisabled} className="flex flex-1 items-center justify-center gap-1.5 rounded-v2-md bg-v2-lake py-[13px] text-[13px] font-bold text-v2-on-lake disabled:opacity-40">
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {`新增 ${items.length} 筆`}
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
