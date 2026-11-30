"use client"

import { useEffect, useMemo, useState } from "react"
import { Bug, CheckCircle2, CircleAlert, Send } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import type { ExceptionItem, ExceptionLevel, ExceptionSource } from "./types"

export interface TestAlertState {
  ok: boolean
  message: string
}

interface ExceptionsViewProps {
  items: ExceptionItem[]
  initialQuery?: string
  loading?: boolean
  onResolve?: (id: string, resolved: boolean) => void | Promise<void>
  onTestAlert?: () => void | Promise<void>
  testAlertPending?: boolean
  testAlertState?: TestAlertState | null
}

type SourceFilter = "all" | ExceptionSource
type StatusFilter = "all" | "open" | "resolved"

const SOURCE_LABELS: Record<ExceptionSource, string> = {
  server: "伺服器",
  client: "前端",
}

const LEVEL_LABELS: Record<ExceptionLevel, string> = {
  error: "錯誤",
  warning: "警告",
  fatal: "嚴重",
}

function levelVariant(level: ExceptionLevel): "destructive" | "secondary" {
  return level === "warning" ? "secondary" : "destructive"
}

function formatTime(value: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Taipei",
  }).format(date)
}

export function ExceptionsView({
  items,
  initialQuery = "",
  loading = false,
  onResolve,
  onTestAlert,
  testAlertPending = false,
  testAlertState = null,
}: ExceptionsViewProps) {
  const [query, setQuery] = useState(initialQuery)
  const [source, setSource] = useState<SourceFilter>("all")
  const [status, setStatus] = useState<StatusFilter>("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    setQuery(initialQuery)
  }, [initialQuery])

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return items.filter((item) => {
      if (source !== "all" && item.source !== source) return false
      if (status === "open" && item.resolvedAt) return false
      if (status === "resolved" && !item.resolvedAt) return false
      if (!normalizedQuery) return true

      return [item.name, item.message, item.route, item.fingerprint]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(normalizedQuery))
    })
  }, [items, query, source, status])

  const selectedItem = items.find((item) => item.id === selectedId) ?? null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">例外紀錄</h1>
          <p className="text-muted-foreground">追蹤前後端錯誤、發生次數與處理狀態</p>
        </div>
        {onTestAlert && (
          <Button
            type="button"
            variant="outline"
            onClick={() => void onTestAlert()}
            disabled={testAlertPending}
            data-testid="test-alert-button"
          >
            <Send />
            {testAlertPending ? "寄送中…" : "寄送測試告警"}
          </Button>
        )}
      </div>

      {testAlertState && (
        <div
          role="status"
          data-testid="test-alert-result"
          className={cn(
            "rounded-lg border px-4 py-3 text-sm",
            testAlertState.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          )}
        >
          {testAlertState.message}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋錯誤名稱、訊息或 route"
          className="sm:max-w-sm"
        />
        <select
          aria-label="來源"
          value={source}
          onChange={(event) => setSource(event.target.value as SourceFilter)}
          className="h-9 rounded-v2-sm border border-input bg-transparent px-3 text-sm"
        >
          <option value="all">全部來源</option>
          <option value="server">伺服器</option>
          <option value="client">前端</option>
        </select>
        <select
          aria-label="狀態"
          value={status}
          onChange={(event) => setStatus(event.target.value as StatusFilter)}
          className="h-9 rounded-v2-sm border border-input bg-transparent px-3 text-sm"
        >
          <option value="all">全部狀態</option>
          <option value="open">未處理</option>
          <option value="resolved">已處理</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, index) => (
            <Card key={index}>
              <CardContent className="space-y-3 p-4">
                <Skeleton className="h-5 w-56" />
                <Skeleton className="h-4 w-full max-w-md" />
                <Skeleton className="h-4 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800">
              <Bug className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold">目前沒有例外紀錄</h3>
            <p className="text-sm text-muted-foreground">
              調整搜尋或篩選條件，或等待新的錯誤發生。
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
          {/* min-w-0 on both grid children keeps long stack/route text from
              expanding the grid track past the phone viewport. */}
          <div className="min-w-0 space-y-2">
            {filteredItems.map((item) => {
              const selected = item.id === selectedId
              return (
                <Card
                  key={item.id}
                  data-testid={`exception-row-${item.id}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  onClick={() => setSelectedId(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      setSelectedId(item.id)
                    }
                  }}
                  className={cn(
                    "cursor-pointer py-0 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50",
                    selected && "ring-2 ring-brand-500"
                  )}
                >
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[11px]">
                        {SOURCE_LABELS[item.source]}
                      </Badge>
                      <Badge variant={levelVariant(item.level)} className="text-[11px]">
                        {LEVEL_LABELS[item.level]}
                      </Badge>
                      {item.resolvedAt ? (
                        <Badge variant="secondary" className="text-[11px]">
                          已處理
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="text-[11px]">
                          未處理
                        </Badge>
                      )}
                      <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                        ×{item.occurrences}
                      </span>
                    </div>

                    <h2 className="mt-2 truncate text-base font-semibold">{item.name}</h2>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {item.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-mono">{item.route ?? "—"}</span>
                      {item.method && <span>{item.method}</span>}
                      {item.status != null && <span>{item.status}</span>}
                      <span className="ml-auto">{formatTime(item.lastSeenAt)}</span>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <div className="min-w-0 lg:sticky lg:top-4 lg:self-start">
            {selectedItem ? (
              <Card data-testid="exception-detail" className="min-w-0 overflow-hidden">
                <CardContent className="space-y-4 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{SOURCE_LABELS[selectedItem.source]}</Badge>
                        <Badge variant={levelVariant(selectedItem.level)}>
                          {LEVEL_LABELS[selectedItem.level]}
                        </Badge>
                        {selectedItem.resolvedAt ? (
                          <Badge variant="secondary">已處理</Badge>
                        ) : (
                          <Badge variant="destructive">未處理</Badge>
                        )}
                      </div>
                      <h2 className="mt-2 break-words text-lg font-semibold">
                        {selectedItem.name}
                      </h2>
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      ×{selectedItem.occurrences}
                    </span>
                  </div>

                  <p className="break-words text-sm">{selectedItem.message}</p>

                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Route</dt>
                      <dd className="break-all font-mono">{selectedItem.route ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Method</dt>
                      <dd>{selectedItem.method ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Status</dt>
                      <dd>{selectedItem.status ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Environment</dt>
                      <dd>{selectedItem.environment}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">First seen</dt>
                      <dd>{formatTime(selectedItem.firstSeenAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Last seen</dt>
                      <dd>{formatTime(selectedItem.lastSeenAt)}</dd>
                    </div>
                    {selectedItem.requestId && (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">Request ID</dt>
                        <dd className="break-all font-mono">{selectedItem.requestId}</dd>
                      </div>
                    )}
                  </dl>

                  {selectedItem.stack && (
                    <div>
                      <h3 className="mb-1 text-xs font-semibold text-muted-foreground">Stack</h3>
                      <pre
                        data-testid="exception-stack"
                        className="max-h-64 max-w-full overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100"
                      >
                        {selectedItem.stack}
                      </pre>
                    </div>
                  )}

                  {selectedItem.context && (
                    <div>
                      <h3 className="mb-1 text-xs font-semibold text-muted-foreground">Context</h3>
                      <pre
                        data-testid="exception-context"
                        className="max-h-48 max-w-full overflow-auto rounded-lg bg-slate-100 p-3 text-[11px] leading-relaxed dark:bg-slate-800"
                      >
                        {JSON.stringify(selectedItem.context, null, 2)}
                      </pre>
                    </div>
                  )}

                  {onResolve && (
                    <Button
                      type="button"
                      variant={selectedItem.resolvedAt ? "outline" : "default"}
                      onClick={() => void onResolve(selectedItem.id, !selectedItem.resolvedAt)}
                    >
                      <CheckCircle2 />
                      {selectedItem.resolvedAt ? "取消已處理" : "標記已處理"}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
                  <CircleAlert className="h-6 w-6" />
                  選擇一筆例外查看詳情
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
