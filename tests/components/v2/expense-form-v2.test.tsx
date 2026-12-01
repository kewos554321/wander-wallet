import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"

vi.mock("next/font/google", () => ({
  Noto_Serif_TC: () => ({ variable: "font-var-serif" }),
  Noto_Sans_TC: () => ({ variable: "font-var-sans" }),
}))
const mockPush = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }))
const mockAuthFetch = vi.fn()
vi.mock("@/components/auth/liff-provider", () => ({
  useAuthFetch: () => mockAuthFetch,
  useLiff: () => ({ user: { id: "u1", preferences: null }, isDevMode: false, canSendMessages: false }),
}))
vi.mock("@/lib/hooks", async (orig) => ({
  ...(await orig()),
  useProjectData: () => ({
    project: { id: "p1", name: "東京", currency: "TWD" },
    members: [
      { id: "a", displayName: "小雨", userId: "u1", user: { id: "u1" } },
      { id: "b", displayName: "志明", userId: null, user: null },
    ],
    loading: false,
    projectCurrency: "TWD",
  }),
}))
const mockSave = vi.fn()
const mockRemove = vi.fn()
let mockCanNotifyLine = false
let mockNotifyDefaults = { create: false, update: false, delete: false }
vi.mock("@/lib/hooks/useSaveExpense", () => ({
  useSaveExpense: () => ({ save: mockSave, remove: mockRemove, saving: false, uploadingImage: false, deleting: false, canNotifyLine: mockCanNotifyLine, notifyDefaults: mockNotifyDefaults }),
}))
// Renders the current location so tests can observe the shared geolocation
// helper's result being applied to the draft (the real picker is a full UI
// widget we don't need here).
vi.mock("@/components/v2/expense-form/location-picker-v2", () => ({
  LocationPickerV2: ({ value }: { value: { location: string | null } }) => (
    <span data-testid="location">{value?.location ?? ""}</span>
  ),
}))
const mockGetCurrentLocation = vi.fn()
vi.mock("@/lib/geolocation", () => ({ getCurrentLocation: () => mockGetCurrentLocation() }))

import { ExpenseFormV2 } from "@/components/v2/expense-form/expense-form-v2"

describe("ExpenseFormV2", () => {
  beforeEach(() => {
    mockSave.mockReset().mockResolvedValue({ ok: true })
    mockRemove.mockReset().mockResolvedValue({ ok: true })
    mockPush.mockReset()
    mockAuthFetch.mockReset()
    mockGetCurrentLocation.mockReset().mockResolvedValue(null)
    mockCanNotifyLine = false
    mockNotifyDefaults = { create: false, update: false, delete: false }
  })

  it("starts the create LINE toggle unchecked when create notifications are off by default", () => {
    mockCanNotifyLine = true
    mockNotifyDefaults = { create: false, update: true, delete: true }
    render(<ExpenseFormV2 projectId="p1" mode="create" />)
    const checkbox = screen.getByRole("checkbox", { name: /通知 LINE 群組/ })
    expect(checkbox).toBeEnabled()
    expect(checkbox).not.toBeChecked()
  })

  it("starts the create LINE toggle checked when create notifications are on by default", () => {
    mockCanNotifyLine = true
    mockNotifyDefaults = { create: true, update: true, delete: true }
    render(<ExpenseFormV2 projectId="p1" mode="create" />)
    expect(screen.getByRole("checkbox", { name: /通知 LINE 群組/ })).toBeChecked()
  })

  it("uses the update default for the edit-mode LINE toggle", async () => {
    mockCanNotifyLine = true
    mockNotifyDefaults = { create: true, update: false, delete: true }
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "e1",
        amount: 100,
        currency: "TWD",
        description: "晚餐",
        category: "food",
        image: null,
        location: null,
        latitude: null,
        longitude: null,
        expenseDate: new Date(2026, 10, 16, 19).toISOString(),
        payers: [{ memberId: "a", amount: 100, member: { id: "a", displayName: "小雨" } }],
        participants: [{ memberId: "a", shareAmount: 100, member: { id: "a", displayName: "小雨" } }],
        splitDetail: null,
      }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    expect(await screen.findByDisplayValue("晚餐")).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: /通知 LINE 群組/ })).not.toBeChecked()
  })

  it("uses the delete default for the delete confirmation toggle", async () => {
    mockCanNotifyLine = true
    mockNotifyDefaults = { create: true, update: true, delete: false }
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "e1",
        amount: 100,
        currency: "TWD",
        description: "晚餐",
        category: "food",
        image: null,
        location: null,
        latitude: null,
        longitude: null,
        expenseDate: new Date(2026, 10, 16, 19).toISOString(),
        payers: [{ memberId: "a", amount: 100, member: { id: "a", displayName: "小雨" } }],
        participants: [{ memberId: "a", shareAmount: 100, member: { id: "a", displayName: "小雨" } }],
        splitDetail: null,
      }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    expect(await screen.findByDisplayValue("晚餐")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "刪除此筆" }))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByRole("checkbox", { name: /通知 LINE 群組/ })).not.toBeChecked()
  })

  it("creates with the current user as the sole payer and participant", async () => {
    render(<ExpenseFormV2 projectId="p1" mode="create" />)
    fireEvent.change(await screen.findByLabelText("金額"), { target: { value: "100" } })
    fireEvent.change(screen.getByLabelText(/描述/), { target: { value: "晚餐" } })
    fireEvent.click(screen.getByRole("button", { name: "新增支出 · TWD 100" }))
    await waitFor(() => expect(mockSave).toHaveBeenCalled())
    const req = mockSave.mock.calls[0][0]
    expect(req.mode).toBe("create")
    expect(req.payload.payers).toEqual([{ memberId: "a", amount: 100 }])
    // A new expense starts with only the current user sharing it; co-splitters
    // are added explicitly.
    expect(req.payload.participants).toEqual([{ memberId: "a", shareAmount: 100 }])
    expect(req.payload.splitDetail).toBeNull()
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/projects/p1/expenses"))
  })

  it("auto-fills the category from the description on blur", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, data: { category: "food", confidence: 0.9 } }),
    })
    render(<ExpenseFormV2 projectId="p1" mode="create" />)
    const description = await screen.findByLabelText(/描述/)
    fireEvent.change(description, { target: { value: "一蘭拉麵晚餐" } })
    fireEvent.blur(description)

    await waitFor(() =>
      expect(mockAuthFetch).toHaveBeenCalledWith(
        "/api/expenses/categorize",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ description: "一蘭拉麵晚餐" }),
        }),
      ),
    )
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /類別 · 日期 · 地點 · 收據圖片/ })).toHaveTextContent("餐飲"),
    )
  })

  it("shows the save error and stays", async () => {
    mockSave.mockResolvedValueOnce({ ok: false, error: "新增失敗" })
    render(<ExpenseFormV2 projectId="p1" mode="create" />)
    fireEvent.change(await screen.findByLabelText("金額"), { target: { value: "100" } })
    fireEvent.change(screen.getByLabelText(/描述/), { target: { value: "晚餐" } })
    fireEvent.click(screen.getByRole("button", { name: "新增支出 · TWD 100" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("新增失敗")
    expect(mockPush).not.toHaveBeenCalled()
  })

  it("loads an expense for edit and saves with PUT data", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "e1",
        amount: 100,
        currency: "TWD",
        description: "晚餐",
        category: "food",
        image: null,
        location: null,
        latitude: null,
        longitude: null,
        expenseDate: new Date(2026, 10, 16, 19).toISOString(),
        payers: [{ memberId: "b", amount: 100, member: { id: "b", displayName: "志明" } }],
        participants: [
          { memberId: "a", shareAmount: 60, member: { id: "a", displayName: "小雨" } },
          { memberId: "b", shareAmount: 40, member: { id: "b", displayName: "志明" } },
        ],
        splitDetail: { version: 1, personalItems: {}, customShares: { a: 60 } },
      }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    expect(await screen.findByDisplayValue("晚餐")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "儲存變更 · TWD 100" }))
    await waitFor(() => expect(mockSave).toHaveBeenCalled())
    const req = mockSave.mock.calls[0][0]
    expect(req.mode).toBe("edit")
    expect(req.expenseId).toBe("e1")
    expect(req.payload.payers).toEqual([{ memberId: "b", amount: 100 }])
    expect(req.payload.splitDetail).toEqual({ version: 1, personalItems: {}, customShares: { a: 60 } })
  })

  it("loads a multi-payer expense for edit and keeps the stored payer amounts on save", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "e2",
        amount: 100,
        currency: "TWD",
        description: "共乘",
        category: "transport",
        image: null,
        location: null,
        latitude: null,
        longitude: null,
        expenseDate: new Date(2026, 10, 16, 19).toISOString(),
        payers: [
          { memberId: "a", amount: 30, member: { id: "a", displayName: "小雨" } },
          { memberId: "b", amount: 70, member: { id: "b", displayName: "志明" } },
        ],
        participants: [
          { memberId: "a", shareAmount: 50, member: { id: "a", displayName: "小雨" } },
          { memberId: "b", shareAmount: 50, member: { id: "b", displayName: "志明" } },
        ],
        splitDetail: null,
      }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e2" mode="edit" />)
    expect(await screen.findByDisplayValue("共乘")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "儲存變更 · TWD 100" }))
    await waitFor(() => expect(mockSave).toHaveBeenCalled())
    const req = mockSave.mock.calls[0][0]
    expect(req.payload.payers).toEqual([
      { memberId: "a", amount: 30 },
      { memberId: "b", amount: 70 },
    ])
  })

  it("deletes after confirmation in edit mode", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "e1",
        amount: 100,
        currency: "TWD",
        description: "晚餐",
        category: "food",
        image: null,
        location: null,
        latitude: null,
        longitude: null,
        expenseDate: new Date().toISOString(),
        payers: [{ memberId: "a", amount: 100, member: { id: "a", displayName: "小雨" } }],
        participants: [{ memberId: "a", shareAmount: 100, member: { id: "a", displayName: "小雨" } }],
        splitDetail: null,
      }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    fireEvent.click(await screen.findByRole("button", { name: "刪除此筆" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("晚餐")).toBeInTheDocument()
    expect(within(dialog).getByText("TWD 100")).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole("button", { name: "刪除這筆支出" }))
    await waitFor(() => expect(mockRemove).toHaveBeenCalledWith(expect.objectContaining({ expenseId: "e1" })))
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/projects/p1/expenses"))
  })

  it("prefills the current location in create mode via the shared geolocation helper", async () => {
    mockGetCurrentLocation.mockResolvedValueOnce({ location: "台北市", latitude: 25.03, longitude: 121.56 })
    render(<ExpenseFormV2 projectId="p1" mode="create" />)
    fireEvent.click(screen.getByRole("button", { name: /日期 · 地點 · 收據圖片/ }))
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("台北市"))
  })

  it("does not fetch the current location in edit mode", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "e1",
        amount: 100,
        currency: "TWD",
        description: "晚餐",
        category: "food",
        image: null,
        location: null,
        latitude: null,
        longitude: null,
        expenseDate: new Date().toISOString(),
        payers: [{ memberId: "a", amount: 100, member: { id: "a", displayName: "小雨" } }],
        participants: [{ memberId: "a", shareAmount: 100, member: { id: "a", displayName: "小雨" } }],
        splitDetail: null,
      }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    await screen.findByDisplayValue("晚餐")
    expect(mockGetCurrentLocation).not.toHaveBeenCalled()
  })

  it("alerts and redirects to the expenses list when the edit-mode load response is not ok", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
    mockAuthFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: "找不到支出" }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining("無法載入支出資料")))
    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining("找不到支出"))
    expect(mockPush).toHaveBeenCalledWith("/projects/p1/expenses")
    alertSpy.mockRestore()
  })

  it("alerts and redirects to the expenses list when the edit-mode load throws", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
    mockAuthFetch.mockRejectedValueOnce(new Error("網路錯誤"))
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining("載入失敗")))
    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining("網路錯誤"))
    expect(mockPush).toHaveBeenCalledWith("/projects/p1/expenses")
    alertSpy.mockRestore()
  })

  it("keeps a legacy 60/40 split when only the description changes", async () => {
    mockAuthFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "e1",
        amount: 100,
        currency: "TWD",
        description: "晚餐",
        category: "food",
        image: null,
        location: null,
        latitude: null,
        longitude: null,
        expenseDate: new Date(2026, 10, 16, 19).toISOString(),
        payers: [{ memberId: "a", amount: 100, member: { id: "a", displayName: "小雨" } }],
        participants: [
          { memberId: "a", shareAmount: 60, member: { id: "a", displayName: "小雨" } },
          { memberId: "b", shareAmount: 40, member: { id: "b", displayName: "志明" } },
        ],
        // Legacy expense: no stored splitDetail even though the split isn't equal.
        splitDetail: null,
      }),
    })
    render(<ExpenseFormV2 projectId="p1" expenseId="e1" mode="edit" />)
    const descriptionInput = await screen.findByDisplayValue("晚餐")
    fireEvent.change(descriptionInput, { target: { value: "晚餐（補發票）" } })
    fireEvent.click(screen.getByRole("button", { name: "儲存變更 · TWD 100" }))
    await waitFor(() => expect(mockSave).toHaveBeenCalled())
    const req = mockSave.mock.calls[0][0]
    expect(req.payload.participants).toEqual([
      { memberId: "a", shareAmount: 60 },
      { memberId: "b", shareAmount: 40 },
    ])
  })
})
