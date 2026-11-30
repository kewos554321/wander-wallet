"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ExceptionsView } from "@/components/admin/exceptions/exceptions-view"
import type { TestAlertState } from "@/components/admin/exceptions/exceptions-view"
import type { ExceptionItem } from "@/components/admin/exceptions/types"

function ExceptionsAdmin() {
  const searchParams = useSearchParams()
  const q = searchParams.get("q") ?? ""
  const [items, setItems] = useState<ExceptionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [sendingAlert, setSendingAlert] = useState(false)
  const [alertState, setAlertState] = useState<TestAlertState | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams({ limit: "100", offset: "0" })
        if (q) params.set("q", q)

        const response = await fetch(`/api/admin/exceptions?${params.toString()}`)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)

        const data = await response.json()
        if (!cancelled) setItems(Array.isArray(data.items) ? data.items : [])
      } catch {
        if (!cancelled) setError("載入例外紀錄失敗")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [q, reloadKey])

  const handleResolve = useCallback(async (id: string, resolved: boolean) => {
    const response = await fetch(`/api/admin/exceptions/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resolved }),
    })
    if (!response.ok) return

    const updated = await response.json()
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              resolvedAt:
                updated.resolvedAt ??
                (resolved ? new Date().toISOString() : null),
            }
          : item
      )
    )
  }, [])

  const handleTestAlert = useCallback(async () => {
    setSendingAlert(true)
    setAlertState(null)

    try {
      const response = await fetch("/api/admin/exceptions/test-alert", {
        method: "POST",
      })
      const data = await response.json().catch(() => ({}))
      if (response.ok && data.ok) {
        setAlertState({
          ok: true,
          message: `已寄出測試告警到 ${data.to ?? "ALERT_EMAIL_TO"}`,
        })
      } else {
        setAlertState({
          ok: false,
          message: data.error ?? `寄送失敗（HTTP ${response.status}）`,
        })
      }
    } catch {
      setAlertState({ ok: false, message: "無法連線到測試端點" })
    } finally {
      setSendingAlert(false)
    }
  }, [])

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="rounded-md border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-700"
          >
            重試
          </button>
        </div>
      )}
      <ExceptionsView
        items={items}
        initialQuery={q}
        loading={loading}
        onResolve={handleResolve}
        onTestAlert={handleTestAlert}
        testAlertPending={sendingAlert}
        testAlertState={alertState}
      />
    </div>
  )
}

export default function Page() {
  return (
    <Suspense
      fallback={<div className="p-6 text-sm text-muted-foreground">載入中…</div>}
    >
      <ExceptionsAdmin />
    </Suspense>
  )
}
