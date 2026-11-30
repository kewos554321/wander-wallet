"use client"

import { useEffect } from "react"
import { reportClientException } from "@/lib/monitoring/client"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    reportClientException(error)
  }, [error])

  return (
    <html lang="zh-TW">
      <body>
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h1 className="text-xl font-bold text-slate-900">發生錯誤</h1>
            <p className="mt-2 text-sm text-slate-600">
              應用程式暫時無法載入。你可以重試，或稍後再回來。
            </p>
            <button
              type="button"
              onClick={reset}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              重試
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
