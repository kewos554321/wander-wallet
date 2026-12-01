"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuthFetch, useLiff } from "@/components/auth/liff-provider"
import { V2TopBar } from "@/components/v2/layout/v2-top-bar"
import { DeleteExpenseSheet } from "@/components/v2/expenses/delete-expense-sheet"
import { useProjectData } from "@/lib/hooks"
import { useCurrencyConversion } from "@/lib/hooks/useCurrencyConversion"
import { resolvePreviewRate } from "@/lib/currency-conversion"
import { useSaveExpense } from "@/lib/hooks/useSaveExpense"
import { buildExpenseChanges, type ExpenseSnapshot } from "@/lib/expense-changes"
import { buildExpensePayload } from "@/lib/expense-payload"
import { primaryPayerId } from "@/lib/expense-payers"
import { getCurrentLocation } from "@/lib/geolocation"
import type { SplitDetail } from "@/lib/expense-split"
import { ExpenseFormV2View } from "./expense-form-v2-view"
import { useExpenseDraft, type DraftInit } from "./use-expense-draft"
import type { CategorizeDescription } from "./use-category-classifier"
import { recentRatesFor, type RecentRate } from "@/lib/recent-rates"

interface LoadedExpense {
  amount: number
  currency: string | null
  exchangeRate?: number | null
  rateKind?: string | null
  rateDate?: string | null
  description: string | null
  category: string | null
  image: string | null
  location: string | null
  latitude: number | null
  longitude: number | null
  expenseDate: string
  payers: { memberId: string; amount: number }[]
  participants: { memberId?: string; shareAmount: number; member?: { id: string } }[]
  splitDetail?: SplitDetail | null
}

interface Props {
  projectId: string
  expenseId?: string
  mode: "create" | "edit"
}

export function ExpenseFormV2({ projectId, expenseId, mode }: Props) {
  const router = useRouter()
  const authFetch = useAuthFetch()
  const { user } = useLiff()
  const { project, members, loading: projectLoading, projectCurrency } = useProjectData(projectId)
  const [expense, setExpense] = useState<LoadedExpense | null>(null)
  const [expenseLoading, setExpenseLoading] = useState(mode === "edit")

  // Rates recently used on this project, for the sheet's reuse list. Memoised
  // (and kept above the early returns, so the hook order is stable). The
  // expense being edited is excluded so the top row is the previous use, not
  // the expense you're already editing.
  const recentRates = useCallback(
    (currency: string) =>
      recentRatesFor({ expenses: project?.expenses ?? [], fromCurrency: currency, excludeExpenseId: expenseId }),
    [project, expenseId],
  )

  // Best-effort AI categorisation. Null means "no suggestion" so the form
  // keeps whatever the user has chosen.
  const categorize = useCallback<CategorizeDescription>(
    async (description) => {
      try {
        const res = await authFetch("/api/expenses/categorize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description }),
        })
        if (!res.ok) return null
        const data = await res.json()
        return typeof data?.data?.category === "string"
          ? { category: data.data.category, confidence: Number(data.data.confidence) || 0 }
          : null
      } catch {
        return null
      }
    },
    [authFetch],
  )

  useEffect(() => {
    if (mode !== "edit" || !expenseId) return
    let cancelled = false
    async function load() {
      try {
        const res = await authFetch(`/api/projects/${projectId}/expenses/${expenseId}`)
        if (res.ok) {
          const data = await res.json()
          if (!cancelled) setExpense(data)
        } else {
          // Match the original fetchExpenseData error handling exactly
          // (components/expense/expense-form.tsx): surface the failure with an
          // alert and bounce back to the expenses list.
          const errorData = await res.json().catch(() => ({}))
          const errorMsg = errorData.error || `載入失敗 (${res.status})`
          console.error("載入支出失敗:", res.status, errorData)
          alert(`無法載入支出資料：${errorMsg}`)
          router.push(`/projects/${projectId}/expenses`)
        }
      } catch (error) {
        console.error("獲取資料錯誤:", error)
        alert(`載入失敗：${error instanceof Error ? error.message : "未知錯誤"}`)
        router.push(`/projects/${projectId}/expenses`)
      } finally {
        if (!cancelled) setExpenseLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, expenseId, mode])

  const title = mode === "create" ? "新增支出" : "編輯支出"
  if (projectLoading || expenseLoading) {
    return (
        <div className="mx-auto max-w-md">
          <V2TopBar title={title} backHref={`/projects/${projectId}`} />
          <div data-testid="v2-expense-form-skeleton" className="space-y-3 p-4">
            <div className="h-28 animate-pulse rounded-v2-lg bg-v2-sand" />
            <div className="h-40 animate-pulse rounded-2xl bg-v2-sand" />
          </div>
        </div>
    )
  }
  if (mode === "edit" && !expense) {
    return (
        <div className="mx-auto max-w-md">
          <V2TopBar title={title} backHref={`/projects/${projectId}`} />
          <p className="py-8 text-center text-v2-ink-muted">找不到這筆支出</p>
        </div>
    )
  }

  const currentMemberId = members.find((m) => m.user?.id === user?.id)?.id ?? members[0]?.id ?? ""
  const draftMembers = members.map((m) => ({
    id: m.id,
    displayName: m.displayName,
    image: m.user?.image ?? null,
    userId: m.userId,
    isCurrentUser: m.id === currentMemberId,
    isPlaceholder: !m.userId,
    remainderDiscrepancy: m.remainderDiscrepancy ?? 0,
  }))
  const init: DraftInit = {
    members: draftMembers,
    currency: projectCurrency,
    projectCurrency,
    paidBy: currentMemberId,
    expense: expense
      ? {
          amount: Number(expense.amount),
          currency: expense.currency || projectCurrency,
          exchangeRate: expense.exchangeRate ?? null,
          rateKind: expense.rateKind ?? null,
          rateDate: expense.rateDate ?? null,
          description: expense.description,
          category: expense.category,
          payers: expense.payers.map((p) => ({ memberId: p.memberId, amount: Number(p.amount) })),
          expenseDate: expense.expenseDate,
          location: expense.location,
          latitude: expense.latitude,
          longitude: expense.longitude,
          image: expense.image,
          participants: expense.participants.map((p) => ({
            memberId: p.member?.id ?? p.memberId ?? "",
            shareAmount: Number(p.shareAmount),
          })),
          splitDetail: expense.splitDetail ?? null,
        }
      : undefined,
  }

  return (
      <div className="mx-auto max-w-md">
        <LoadedForm
          key={expenseId ?? "new"}
          projectId={projectId}
          expenseId={expenseId}
          mode={mode}
          projectName={project?.name ?? ""}
          init={init}
          original={expense}
          projectCurrency={projectCurrency}
          recentRates={recentRates}
          categorize={categorize}
        />
      </div>
  )
}

function LoadedForm({
  projectId,
  expenseId,
  mode,
  projectName,
  init,
  original,
  projectCurrency,
  recentRates,
  categorize,
}: Props & {
  projectName: string
  init: DraftInit
  original: LoadedExpense | null
  projectCurrency: string
  recentRates: (currency: string) => RecentRate[]
  categorize: CategorizeDescription
}) {
  const router = useRouter()
  const { save, remove, saving, uploadingImage, deleting, canNotifyLine, notifyDefaults } = useSaveExpense(projectId)
  const defaultNotifyLine = mode === "create" ? notifyDefaults.create : notifyDefaults.update
  // Deletion is a separate action with its own default, so keep its toggle
  // state separate from the save toggle shown in the form.
  const [deleteNotifyLine, setDeleteNotifyLine] = useState(notifyDefaults.delete)
  const { exchangeRates, ratesTimestamp, refetch: refetchRates } = useCurrencyConversion({
    projectCurrency,
    autoFetch: false,
  })
  const previewRateInfo = useCallback(
    (currency: string) => resolvePreviewRate(currency, projectCurrency, exchangeRates),
    [projectCurrency, exchangeRates],
  )
  // Extra detail for the rate editor sheet: the live rate + when it was last fetched.
  const rateContext = useCallback(
    (currency: string) => ({
      liveRate: resolvePreviewRate(currency, projectCurrency, exchangeRates).rate,
      liveTimestamp: ratesTimestamp,
    }),
    [projectCurrency, exchangeRates, ratesTimestamp],
  )
  const draft = useExpenseDraft({ ...init, notifyLine: defaultNotifyLine }, previewRateInfo)
  const selectedCurrency = draft.state.currency
  useEffect(() => {
    if (selectedCurrency && selectedCurrency !== projectCurrency && !exchangeRates) {
      refetchRates()
    }
  }, [selectedCurrency, projectCurrency, exchangeRates, refetchRates])
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [showDelete, setShowDelete] = useState(false)

  useEffect(() => {
    // Match the original expense form: auto-fill the current
    // location on mount, create mode only, via the shared silent-failure helper.
    if (mode !== "create") return
    let cancelled = false
    getCurrentLocation().then((loc) => {
      if (loc && !cancelled) draft.actions.setLocation(loc)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])
  const nameOf = (id: string) => init.members.find((m) => m.id === id)?.displayName ?? "未知"
  const payerLabel = (payers: { memberId: string; amount: number }[]) =>
    payers.map((p) => nameOf(p.memberId)).join("、") || "無"
  const primaryPayerNameOf = (payers: { memberId: string; amount: number }[]) =>
    nameOf(primaryPayerId(payers.map((p) => ({ memberId: p.memberId, amount: Number(p.amount) }))))

  async function handleSubmit() {
    const { state, derived } = draft
    if (derived.error) return
    setSubmitError(null)
    const category = state.category || "other"
    const description = state.description.trim() || null
    const next: ExpenseSnapshot = {
      amount: derived.splitInput.amount,
      currency: state.currency,
      description,
      category,
      payers: derived.payers,
      payerLabel: payerLabel(derived.payers),
      expenseDate: state.expenseDate,
      location: state.location.location,
      image: state.image.pendingFile ? "pending" : state.image.image,
      participantIds: derived.splitInput.participantIds,
    }
    const changes =
      mode === "edit" && original
        ? buildExpenseChanges(
            {
              amount: Number(original.amount),
              currency: original.currency ?? state.currency,
              description: original.description,
              category: original.category,
              payers: original.payers,
              payerLabel: payerLabel(original.payers),
              expenseDate: new Date(original.expenseDate),
              location: original.location,
              image: original.image,
              participantIds: original.participants.map((p) => p.member?.id ?? p.memberId ?? ""),
            },
            next,
            { imageReplaced: state.image.pendingFile !== null }
          )
        : []
    const result = await save({
      mode,
      expenseId,
      payload: buildExpensePayload(draft),
      image: {
        url: state.image.image,
        pendingFile: state.image.pendingFile,
        // Original `handleRemoveImage` semantics:
        // an image gets queued for R2 deletion only when the final image URL
        // differs from the one the expense was loaded with (removed or replaced).
        pendingDeleteUrl: original?.image && original.image !== state.image.image ? original.image : null,
      },
      notification: { requested: state.notifyLine, projectName, payerName: primaryPayerNameOf(derived.payers), changes },
    })
    if (!result.ok) {
      setSubmitError(result.error)
      return
    }
    router.push(`/projects/${projectId}/expenses`)
  }

  async function handleDelete() {
    if (!expenseId || !original) return
    setDeleteError(null)
    const result = await remove({
      expenseId,
      notification: {
        requested: deleteNotifyLine,
        projectName,
        payerName: primaryPayerNameOf(original.payers),
        amount: Number(original.amount),
        description: original.description,
        category: original.category,
        participantCount: original.participants.length,
      },
    })
    if (!result.ok) {
      setDeleteError(result.error)
      return
    }
    router.push(`/projects/${projectId}/expenses`)
  }

  return (
    <>
      <ExpenseFormV2View
        mode={mode}
        projectId={projectId}
        members={init.members}
        draft={draft}
        canNotifyLine={canNotifyLine}
        submitting={saving || uploadingImage}
        submitError={submitError}
        onSubmit={handleSubmit}
        onRequestDelete={
          mode === "edit"
            ? () => {
                setDeleteError(null)
                setShowDelete(true)
              }
            : undefined
        }
        projectCurrency={projectCurrency}
        previewRateInfo={previewRateInfo}
        rateContext={rateContext}
        recentRates={recentRates}
        categorize={categorize}
      />
      <DeleteExpenseSheet
        open={showDelete}
        onClose={() => setShowDelete(false)}
        onConfirm={handleDelete}
        loading={deleting}
        error={deleteError}
        expense={
          original
            ? {
                description: original.description,
                amount: Number(original.amount),
                currency: original.currency || projectCurrency,
                category: original.category,
                expenseDate: original.expenseDate,
                payerName: primaryPayerNameOf(original.payers),
                participantCount: original.participants.length,
              }
            : null
        }
        canNotifyLine={canNotifyLine}
        notifyLine={deleteNotifyLine}
        onNotifyLineChange={setDeleteNotifyLine}
      />
    </>
  )
}
