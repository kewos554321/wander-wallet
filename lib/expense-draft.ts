import { buildSplitDetail, computeShares, type SplitDetail } from "@/lib/expense-split"
import { derivePayerShares, type PayerShare } from "@/lib/expense-payers"
import type { PreviewRateInfo } from "@/lib/currency-conversion"
import type { ImagePickerValue } from "@/types/image"
import {
  deriveSplit,
  newSplitItem,
  withAddedItem,
  withClearedCustomShare,
  withCustomShare,
  withPersonalAll,
  withPoolAll,
  withRemovedItem,
  withToggledPersonalMember,
  withToggledPool,
  withUpdatedItem,
  type SplitDraftItem,
} from "@/lib/split-draft"

export type DraftItem = SplitDraftItem

export interface DraftMember {
  id: string
  displayName: string
  image?: string | null
  /** Linked account id; used as the stable avatar seed when present. */
  userId?: string | null
  /** True for the signed-in user; their avatar fallback uses the lake brand colour. */
  isCurrentUser?: boolean
  /** True for a member with no linked account (旅伴頁面的「佔位旅伴」). */
  isPlaceholder?: boolean
  /** Per-project remainder ledger; decides which member absorbs a rounding unit. */
  remainderDiscrepancy?: number
}

export interface DraftExpense {
  amount: number
  currency: string
  exchangeRate?: number | null
  rateKind?: string | null
  rateDate?: string | null
  description: string | null
  category: string | null
  payers: { memberId: string; amount: number }[]
  expenseDate: string
  location: string | null
  latitude: number | null
  longitude: number | null
  image: string | null
  participants: { memberId: string; shareAmount: number }[]
  splitDetail: SplitDetail | null
}

export interface DraftInit {
  members: DraftMember[]
  currency: string
  /** Settlement currency; defaults to `currency` when omitted. */
  projectCurrency?: string
  paidBy: string
  /** Initial state of the LINE notify toggle; defaults to on. */
  notifyLine?: boolean
  expense?: DraftExpense
}

export type DraftRateKind = "market" | "custom" | null

export interface DraftState {
  amount: string
  currency: string
  exchangeRate: string
  ratePinned: boolean
  rateKind: DraftRateKind
  rateDate: string | null
  description: string
  category: string
  payerIds: string[]
  pinnedPayerAmounts: Record<string, string>
  expenseDate: Date
  location: { location: string | null; latitude: number | null; longitude: number | null }
  image: ImagePickerValue
  notifyLine: boolean
  pool: string[]
  personalMode: boolean
  personalItems: Record<string, DraftItem[]>
  personalMembers: string[]
  customShares: Record<string, string>
}

export interface DraftActions {
  setAmount: (value: string) => void
  setCurrency: (code: string) => void
  setExchangeRate: (value: string) => void
  setRatePinned: (value: boolean) => void
  setRateKind: (value: DraftRateKind) => void
  setRateDate: (value: string | null) => void
  setDescription: (value: string) => void
  setCategory: (value: string) => void
  setExpenseDate: (value: Date) => void
  setLocation: (value: DraftState["location"]) => void
  setImage: (value: ImagePickerValue) => void
  setNotifyLine: (value: boolean) => void
  setPersonalMode: (value: boolean) => void
  togglePayer: (id: string) => void
  setPayersAll: (selectAll: boolean) => void
  setPayerAmount: (id: string, value: string) => void
  clearPayerAmount: (id: string) => void
  togglePool: (id: string) => void
  setPoolAll: (selectAll: boolean) => void
  togglePersonalMember: (id: string) => void
  setPersonalAll: (selectAll: boolean) => void
  addItem: (memberId: string) => void
  updateItem: (memberId: string, itemId: string, field: "name" | "amount", value: string) => void
  removeItem: (memberId: string, itemId: string) => void
  setCustomShare: (memberId: string, value: string) => void
  clearCustomShare: (memberId: string) => void
}

export interface Draft {
  state: DraftState
  actions: DraftActions
  derived: DraftDerived
}

export function initialState(init: DraftInit): DraftState {
  const e = init.expense
  if (!e) {
    return {
      amount: "",
      currency: init.currency,
      exchangeRate: "",
      ratePinned: false,
      rateKind: null,
      rateDate: null,
      description: "",
      category: "",
      payerIds: init.paidBy ? [init.paidBy] : [],
      pinnedPayerAmounts: {},
      expenseDate: new Date(),
      location: { location: null, latitude: null, longitude: null },
      image: { image: null, pendingFile: null, preview: null },
      notifyLine: init.notifyLine ?? true,
      // Start aligned with the payer (only the current user) so a new expense
      // is not silently split across the whole project; add co-splitters via
      // the member pills or 全選.
      pool: init.paidBy ? [init.paidBy] : init.members.slice(0, 1).map((m) => m.id),
      personalMode: false,
      personalItems: {},
      personalMembers: [],
      customShares: {},
    }
  }

  const payerIds = e.payers.map((p) => p.memberId)
  // Seed pinned amounts only when the stored split is not a plain equal split,
  // so re-saving keeps custom amounts without pinning a plain equal split.
  const equal = derivePayerShares({ amount: e.amount, payerIds, pinned: {}, currency: e.currency }).shares
  const isEqualPayerSplit =
    payerIds.length > 0 &&
    e.payers.length === equal.length &&
    e.payers.every((p, i) => Math.abs(Number(p.amount) - equal[i].amount) <= 0.01)
  const pinnedPayerAmounts: Record<string, string> = {}
  if (!isEqualPayerSplit) {
    for (const p of e.payers) pinnedPayerAmounts[p.memberId] = String(Number(p.amount))
  }

  const detail = e.splitDetail
  if (!detail) {
    // Legacy split with no stored splitDetail: a plain equal split also has no
    // stored detail, so we can't tell the two apart from `splitDetail` alone.
    // Compare the stored shares against what a fresh equal split (same
    // computeShares/order a real one would use) would produce; if they
    // differ, seed customShares from every stored share so re-saving keeps
    // the original split instead of silently flattening it to equal. This
    // mirrors the original "all fixed" legacy fallback.
    const participantIds = e.participants.map((p) => p.memberId)
    const equalShares = computeShares({ amount: e.amount, participantIds, personalItems: {}, customShares: {} })
    const isEqual = e.participants.every((p, i) => Math.abs(p.shareAmount - equalShares[i].shareAmount) <= 0.01)
    const customShares: Record<string, string> = {}
    if (!isEqual) {
      for (const p of e.participants) customShares[p.memberId] = String(p.shareAmount)
    }
    return {
      amount: String(e.amount),
      currency: e.currency,
      exchangeRate: e.exchangeRate != null ? String(e.exchangeRate) : "",
      ratePinned: e.exchangeRate != null,
      rateKind: e.rateKind === "project" ? "custom" : ((e.rateKind as DraftRateKind) ?? null),
      rateDate: e.rateDate ?? null,
      description: e.description ?? "",
      category: e.category ?? "",
      payerIds,
      pinnedPayerAmounts,
      expenseDate: new Date(e.expenseDate),
      location: { location: e.location, latitude: e.latitude, longitude: e.longitude },
      image: { image: e.image, pendingFile: null, preview: null },
      notifyLine: init.notifyLine ?? true,
      pool: participantIds,
      personalMode: false,
      personalItems: {},
      personalMembers: [],
      customShares,
    }
  }
  // A member is "personal-only" when their custom share is 0 and they have personal
  // items: they were removed from the shared pool but still hold their own items.
  const personalOnly = new Set(
    Object.entries(detail.customShares ?? {})
      .filter(([id, v]) => v === 0 && (detail.personalItems[id]?.length ?? 0) > 0)
      .map(([id]) => id)
  )
  const personalItems: Record<string, DraftItem[]> = {}
  for (const [id, items] of Object.entries(detail.personalItems ?? {})) {
    personalItems[id] = items.map((i) => newSplitItem(i.name, String(i.amount)))
  }
  const customShares: Record<string, string> = {}
  for (const [id, v] of Object.entries(detail.customShares ?? {})) {
    if (!personalOnly.has(id)) customShares[id] = String(v)
  }
  return {
    amount: String(e.amount),
    currency: e.currency,
    exchangeRate: e.exchangeRate != null ? String(e.exchangeRate) : "",
    ratePinned: e.exchangeRate != null,
    rateKind: e.rateKind === "project" ? "custom" : ((e.rateKind as DraftRateKind) ?? null),
    rateDate: e.rateDate ?? null,
    description: e.description ?? "",
    category: e.category ?? "",
    payerIds,
    pinnedPayerAmounts,
    expenseDate: new Date(e.expenseDate),
    location: { location: e.location, latitude: e.latitude, longitude: e.longitude },
    image: { image: e.image, pendingFile: null, preview: null },
    notifyLine: init.notifyLine ?? true,
    pool: e.participants.map((p) => p.memberId).filter((id) => !personalOnly.has(id)),
    personalMode: Object.keys(personalItems).length > 0,
    personalItems,
    personalMembers: Object.keys(personalItems),
    customShares,
  }
}

export type SetDraftState = (updater: (state: DraftState) => DraftState) => void

export function createDraftActions(setState: SetDraftState, members: DraftMember[]): DraftActions {
  const set = <K extends keyof DraftState>(key: K) => (value: DraftState[K]) =>
    setState((s) => ({ ...s, [key]: value }))
  const memberIds = members.map((m) => m.id)

  return {
    setAmount: set("amount"),
    setCurrency: (code: string) =>
      // Changing currency invalidates a previously-bound rate for this expense.
      setState((s) => ({ ...s, currency: code, exchangeRate: "", ratePinned: false, rateKind: null, rateDate: null })),
    setExchangeRate: set("exchangeRate"),
    setRatePinned: set("ratePinned"),
    setRateKind: set("rateKind"),
    setRateDate: set("rateDate"),
    setDescription: set("description"),
    setCategory: set("category"),
    setExpenseDate: set("expenseDate"),
    setLocation: set("location"),
    setImage: set("image"),
    setNotifyLine: set("notifyLine"),
    setPersonalMode: set("personalMode"),
    // Payer actions: selection is multi-select; `pinnedPayerAmounts` holds
    // manually-set amounts (absent = auto/equal).
    togglePayer: (id: string) =>
      setState((s) => {
        const payerIds = s.payerIds.includes(id) ? s.payerIds.filter((x) => x !== id) : [...s.payerIds, id]
        const pinnedPayerAmounts = { ...s.pinnedPayerAmounts }
        if (!payerIds.includes(id)) delete pinnedPayerAmounts[id]
        return { ...s, payerIds, pinnedPayerAmounts }
      }),
    setPayersAll: (selectAll: boolean) =>
      setState((s) => ({
        ...s,
        payerIds: selectAll ? memberIds : [],
        pinnedPayerAmounts: selectAll ? s.pinnedPayerAmounts : {},
      })),
    // Keep the key even when emptied so the input stays open; an empty value
    // reads as auto below. Mirrors the shared-split custom amount.
    setPayerAmount: (id: string, value: string) =>
      setState((s) => ({ ...s, pinnedPayerAmounts: { ...s.pinnedPayerAmounts, [id]: value } })),
    clearPayerAmount: (id: string) =>
      setState((s) => {
        const pinnedPayerAmounts = { ...s.pinnedPayerAmounts }
        delete pinnedPayerAmounts[id]
        return { ...s, pinnedPayerAmounts }
      }),
    togglePool: (id: string) => setState((s) => ({ ...s, ...withToggledPool(s, id) })),
    setPoolAll: (selectAll: boolean) => setState((s) => ({ ...s, ...withPoolAll(s, memberIds, selectAll) })),
    togglePersonalMember: (id: string) => setState((s) => ({ ...s, ...withToggledPersonalMember(s, id) })),
    setPersonalAll: (selectAll: boolean) => setState((s) => ({ ...s, ...withPersonalAll(s, memberIds, selectAll) })),
    addItem: (memberId: string) => setState((s) => ({ ...s, ...withAddedItem(s, memberId) })),
    updateItem: (memberId: string, itemId: string, field: "name" | "amount", value: string) =>
      setState((s) => ({ ...s, ...withUpdatedItem(s, memberId, itemId, field, value) })),
    removeItem: (memberId: string, itemId: string) => setState((s) => ({ ...s, ...withRemovedItem(s, memberId, itemId) })),
    setCustomShare: (memberId: string, value: string) => setState((s) => ({ ...s, ...withCustomShare(s, memberId, value) })),
    clearCustomShare: (memberId: string) => setState((s) => ({ ...s, ...withClearedCustomShare(s, memberId) })),
  }
}

// In edit mode, order participants the way the expense was originally
// stored (falling back to member order for anyone newly added to the
// pool). computeShares hands any rounding remainder to the first auto
// member, so keeping the stored order keeps that remainder on the same
// person instead of shifting it when the project's member order differs.
export function deriveParticipantOrder(expense: DraftExpense | undefined, members: DraftMember[]): string[] {
  if (!expense) return members.map((m) => m.id)
  const stored = expense.participants.map((p) => p.memberId)
  const storedSet = new Set(stored)
  const extra = members.map((m) => m.id).filter((id) => !storedSet.has(id))
  return [...stored, ...extra]
}

export interface DeriveExpenseDraftInput {
  state: DraftState
  members: DraftMember[]
  projectCurrency: string
  participantOrder: string[]
  previewRateInfo?: (currency: string) => PreviewRateInfo
}

export function deriveExpenseDraft({
  state,
  members,
  projectCurrency,
  participantOrder,
  previewRateInfo,
}: DeriveExpenseDraftInput) {
  const selectedCurrency = state.currency
  const isForeign = selectedCurrency !== projectCurrency
  const rateInfo = isForeign
    ? previewRateInfo?.(selectedCurrency) ?? { rate: null, source: "none" as const }
    : { rate: null, source: "same" as const }
  const autoRate = rateInfo.rate
  const exchangeRateInput = state.exchangeRate ?? ""
  const manualRate = exchangeRateInput.trim() ? Number(exchangeRateInput) : null
  const usableManual = manualRate != null && Number.isFinite(manualRate) && manualRate > 0 ? manualRate : null
  const customRate = state.ratePinned ?? false
  const rate = customRate ? usableManual ?? autoRate : autoRate
  const rateSource = customRate ? ("custom" as const) : rateInfo.source
  // Display provenance: an explicit override kind wins; otherwise the default
  // follows the live feed. The market date stays null for "today"; the view
  // resolves the 市場 label.
  const rateKindDisplay = state.rateKind ?? (rateInfo.source === "live" ? "market" : null)
  const rateDateDisplay = state.rateDate ?? null

  const amountNum = Number(state.amount)
  const discrepancy = Object.fromEntries(members.map((m) => [m.id, m.remainderDiscrepancy ?? 0]))
  // Same currency always allocates (rate 1); foreign needs a known rate.
  const context =
    rate != null || !isForeign
      ? { currency: selectedCurrency, projectCurrency, rate: rate ?? 1, discrepancy }
      : undefined
  const base = deriveSplit(amountNum, participantOrder, state, context)

  const pinnedNumbers: Record<string, number> = {}
  for (const [id, value] of Object.entries(state.pinnedPayerAmounts)) {
    // An emptied pinned field keeps its input open but counts as auto.
    if (value.trim() !== "") pinnedNumbers[id] = Number(value) || 0
  }
  const payerResult = derivePayerShares({ amount: amountNum, payerIds: state.payerIds, pinned: pinnedNumbers, currency: state.currency })
  const payers: PayerShare[] = payerResult.shares
  const payerTotal = payers.reduce((s, p) => s + p.amount, 0)
  const payerMatches = payerResult.ok && Math.abs(payerTotal - amountNum) <= 0.01
  const primaryPayer = state.payerIds.length > 0
    ? payers.reduce((best, p) => (p.amount > best.amount ? p : best), payers[0]).memberId
    : ""

  let error: string | null = null
  const unnamed = base.splitInput.participantIds.find((id) =>
    (state.personalMode ? state.personalItems[id] ?? [] : []).some((i) => !i.name.trim())
  )
  if (state.amount.trim() === "" || !Number.isFinite(amountNum) || amountNum < 0) error = "請輸入有效金額"
  else if (state.payerIds.length === 0) error = "請選擇付款旅伴"
  else if (!payerResult.ok) error = "付款金額合計超過支出金額"
  else if (!payerMatches) error = "付款金額與支出金額不符"
  else if (base.splitInput.participantIds.length === 0) error = "請選擇至少一位分攤旅伴"
  else if (unnamed) error = `${members.find((m) => m.id === unnamed)?.displayName} 有個人項目未填寫名稱`
  else if (base.personalTotal > base.splitInput.amount) error = "個人項目總額不可超過支出總額"
  else if (!base.matches) error = "分攤金額與支出金額不符"

  return {
    ...base,
    splitDetail: buildSplitDetail(base.splitInput),
    payers,
    payerTotal,
    payerMatches,
    primaryPayerId: primaryPayer,
    error,
    rate,
    autoRate,
    customRate,
    rateSource,
    rateKind: rateKindDisplay,
    rateDate: rateDateDisplay,
    rateInput: exchangeRateInput,
    rateEditable: isForeign,
  }
}

export type DraftDerived = ReturnType<typeof deriveExpenseDraft>
