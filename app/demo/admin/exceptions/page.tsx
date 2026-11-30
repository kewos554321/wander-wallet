"use client"

import { useState } from "react"
import { ExceptionsView } from "@/components/admin/exceptions/exceptions-view"
import type { ExceptionItem } from "@/components/admin/exceptions/types"
import { EXCEPTION_FIXTURES } from "./fixtures"

export default function DemoExceptionsPage() {
  const [items, setItems] = useState<ExceptionItem[]>(EXCEPTION_FIXTURES)

  function handleResolve(id: string, resolved: boolean) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, resolvedAt: resolved ? new Date().toISOString() : null }
          : item
      )
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        以下為假資料，不會寫入資料庫。
      </div>
      <ExceptionsView items={items} onResolve={handleResolve} />
    </div>
  )
}
