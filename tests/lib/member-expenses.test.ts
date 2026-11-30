import { describe, it, expect } from "vitest"
import { memberExpenseRecords } from "@/lib/member-expenses"

const expenses = [
  {
    id: "e1",
    description: "晚餐 · 拉麵",
    amount: "1280",
    currency: "JPY",
    expenseDate: "2026-10-08",
    payers: [{ memberId: "m2" }],
    participants: [{ memberId: "m1" }, { memberId: "m2" }],
  },
  {
    id: "e2",
    description: null,
    amount: 800,
    currency: "TWD",
    expenseDate: "2026-10-09",
    payers: [{ memberId: "m1" }],
    participants: [{ memberId: "m1" }],
  },
]

describe("memberExpenseRecords", () => {
  it("splits the member's paid and shared expenses", () => {
    const records = memberExpenseRecords(expenses, "m1")
    expect(records.paid.map((record) => record.id)).toEqual(["e2"])
    expect(records.shared.map((record) => record.id)).toEqual(["e1", "e2"])
  })

  it("keeps the display fields and coerces Decimal strings to numbers", () => {
    const records = memberExpenseRecords(expenses, "m1")
    expect(records.shared[0]).toMatchObject({
      id: "e1",
      description: "晚餐 · 拉麵",
      amount: 1280,
      currency: "JPY",
      expenseDate: "2026-10-08",
    })
    expect(records.paid[0].amount).toBe(800)
  })

  it("returns empty lists when the project has no expenses", () => {
    expect(memberExpenseRecords(undefined, "m1")).toEqual({ paid: [], shared: [] })
    expect(memberExpenseRecords([], "m1")).toEqual({ paid: [], shared: [] })
  })
})
