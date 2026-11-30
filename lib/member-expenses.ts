/** Minimal expense shape needed to explain why a member can't be removed. */
export interface MemberExpenseSource {
  id: string
  description: string | null
  amount: number | string
  currency: string
  expenseDate: string
  payers: { memberId: string }[]
  participants: { memberId: string }[]
}

export interface MemberExpenseRecord {
  id: string
  description: string | null
  amount: number
  currency: string
  expenseDate: string
}

export interface MemberExpenseRecords {
  paid: MemberExpenseRecord[]
  shared: MemberExpenseRecord[]
}

function toRecord(expense: MemberExpenseSource): MemberExpenseRecord {
  return {
    id: expense.id,
    description: expense.description,
    amount: Number(expense.amount),
    currency: expense.currency,
    expenseDate: expense.expenseDate,
  }
}

/**
 * The project detail endpoint already returns its expenses. Derive the two
 * lists the removal guard needs instead of adding another round trip.
 */
export function memberExpenseRecords(
  expenses: MemberExpenseSource[] | null | undefined,
  memberId: string
): MemberExpenseRecords {
  const list = expenses ?? []
  return {
    paid: list
      .filter((expense) => expense.payers.some((payer) => payer.memberId === memberId))
      .map(toRecord),
    shared: list
      .filter((expense) => expense.participants.some((row) => row.memberId === memberId))
      .map(toRecord),
  }
}
