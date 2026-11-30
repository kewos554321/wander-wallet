"use client"

// The production platform layout (Apple/Google-style list rows + detail sheet).
//
// The split model lives in one dedicated component, SplitPanel, rendered INLINE
// on the main screen (no sheet, no expand, no little links). The rest of the
// screen stays lean: amount → description → 分帳 panel → 選填（類別／日期／
// 地點／收據）→ save.
//
// Driven by the SAME `useExpenseDraft` as the rest of the form; the amount card
// + rate sheet are the untouched originals. The field body lives in
// ExpenseFormFields so the AI result page can reuse it.

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { V2TopBar } from "@/components/v2/layout/v2-top-bar"
import { CurrencyToggle } from "@/components/v2/expense-form/currency-toggle"
import { ExpenseFormFields } from "@/components/v2/expense-form/expense-form-fields"
import { FormErrorBar } from "@/components/v2/expense-form/form-error-bar"
import { expenseFormIssues } from "@/components/v2/expense-form/split-guardrails"
import { useMeasuredHeight } from "@/lib/hooks/useMeasuredHeight"
import { formatCurrency } from "@/lib/constants/currencies"
import { DESCRIPTION_REQUIRED } from "@/lib/constants/expenses"
import type { DraftMember, useExpenseDraft } from "@/components/v2/expense-form/use-expense-draft"
import type { CategorizeDescription } from "@/components/v2/expense-form/use-category-classifier"
import type { RecentRate } from "@/lib/recent-rates"

type Draft = ReturnType<typeof useExpenseDraft>

export interface ExpenseFormPlatformViewProps {
  mode: "create" | "edit"
  projectId: string
  members: DraftMember[]
  draft: Draft
  canNotifyLine: boolean
  submitting: boolean
  submitError: string | null
  onSubmit: () => void
  onRequestDelete?: () => void
  projectCurrency?: string
  previewRateInfo?: (currency: string) => { rate: number | null; source: "same" | "live" | "none" }
  rateContext?: (currency: string) => { liveRate: number | null; liveTimestamp: number | null }
  recentRates?: (currency: string) => RecentRate[]
  /** Optional AI classifier; omit to disable auto-categorisation. */
  categorize?: CategorizeDescription
  /** "ledger" = centered table (current after view); "platform" = Apple/Google list + detail sheet. */
  variant?: "ledger" | "platform"
}

export function ExpenseFormPlatformView(props: ExpenseFormPlatformViewProps) {
  const { draft, members, variant = "platform" } = props
  const { state, derived } = draft
  const [showSettlement, setShowSettlement] = useState(false)
  // The save bar is fixed, so the form needs matching bottom space or its last
  // section sits underneath it. Measure instead of guessing: the bar grows
  // when an amount error or the currency toggle appears.
  const { ref: footerRef, height: footerHeight } = useMeasuredHeight<HTMLDivElement>()

  // The split panel gets the specific "who is over" message, not just
  // "分攤金額與支出金額不符".
  const { blockingError, descMissing, amountIssue, splitIssue } = expenseFormIssues(draft, members)
  // submitError is display-only: a failed save must leave the button enabled
  // so the user can retry without losing the draft.
  // The footer shows the first blocker (amount → split → draft error →
  // description) and lets the user jump to it. Split errors still render
  // inline too, but the footer is where the disabled action lives.
  const footerError = blockingError ?? (descMissing ? DESCRIPTION_REQUIRED : null) ?? props.submitError
  const footerTarget: "amount" | "split" | "payer" | "description" | null = amountIssue
    ? "amount"
    : splitIssue
      ? "split"
      : blockingError
        ? "payer"
        : descMissing
          ? "description"
          : null
  const focusFooterTarget = () => {
    if (!footerTarget) return
    const id =
      footerTarget === "amount"
        ? "v2-amount"
        : footerTarget === "split"
          ? "expense-split-result"
          : footerTarget === "description"
            ? "after-desc"
            : "expense-payer-section"
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "center" })
    if (el instanceof HTMLElement) el.focus({ preventScroll: true })
  }
  const amountLabel = formatCurrency(derived.splitInput.amount, state.currency)
  const submitLabel = props.mode === "create" ? `新增支出 · ${amountLabel}` : `儲存變更 · ${amountLabel}`

  const canConvert = props.projectCurrency != null && derived.rate != null && state.currency !== props.projectCurrency
  const displayCurrency = canConvert && showSettlement ? props.projectCurrency! : state.currency

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!blockingError && !descMissing) props.onSubmit()
      }}
    >
      <V2TopBar
        title={props.mode === "create" ? "新增支出" : "編輯支出"}
        backHref={`/projects/${props.projectId}`}
        actions={
          props.mode === "edit" && props.onRequestDelete ? (
            <button type="button" onClick={props.onRequestDelete} aria-label="刪除此筆" className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-v2-coral-soft text-v2-danger">
              <Trash2 className="h-[15px] w-[15px]" />
            </button>
          ) : undefined
        }
      />

      <ExpenseFormFields
        draft={draft}
        members={members}
        projectCurrency={props.projectCurrency}
        displayCurrency={displayCurrency}
        rateContext={props.rateContext}
        recentRates={props.recentRates}
        showNotifyLine={props.canNotifyLine}
        mode={props.mode}
        categorize={props.categorize}
        variant={variant}
      />

      <div style={{ height: footerHeight || 112 }} aria-hidden="true" />

      <div ref={footerRef} className="fixed inset-x-0 bottom-0 z-40 border-t border-v2-line bg-v2-surface px-4 py-3.5">
        <div className="mx-auto max-w-md">
          {footerError && (
            <FormErrorBar
              message={footerError}
              onAction={footerTarget ? focusFooterTarget : undefined}
            />
          )}
          {canConvert && (
            <div className="mb-2.5 flex items-center justify-between text-[12px] font-bold text-v2-ink-muted">
              <span>顯示幣別</span>
              <CurrencyToggle
                currency={state.currency}
                projectCurrency={props.projectCurrency!}
                displayCurrency={displayCurrency ?? state.currency}
                onChange={(code) => setShowSettlement(code === props.projectCurrency)}
              />
            </div>
          )}
          <button type="submit" disabled={!!blockingError || descMissing || props.submitting} className="w-full rounded-v2-md bg-v2-lake py-[15px] text-[15px] font-bold text-v2-on-lake disabled:opacity-40">
            {props.submitting ? "儲存中..." : submitLabel}
          </button>
        </div>
      </div>
    </form>
  )
}
