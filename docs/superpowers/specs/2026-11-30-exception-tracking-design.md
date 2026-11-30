# 例外追蹤系統 — Design Spec

Date: 2026-11-30
Status: proposed
Scope: server + client exception capture, Postgres storage, Resend email alerts, admin viewer

## Goal

1. 捕捉前後端未處理的例外，以及 API route 自行 catch 後回傳的 5xx。
2. 將例外可靠地寫入自己的 Postgres，依 fingerprint 聚合，避免資料表爆炸。
3. 只在 production 針對新錯誤寄送最小化的 Email 告警。
4. 在 `/admin/exceptions` 提供搜尋、篩選、查看 stack/context、標記已處理。
5. 例外內容不經過第三方；只有 Email 摘要經過 Resend。
6. 先在 `/demo/admin/exceptions` 用假資料預覽，與廣告後台共用同一個 admin 外殼；確認 UI 後再接真 API 到 `/admin/exceptions`。

## Non-goals

- 不自動修復既有 bug。本系統只負責發現、儲存、告警、查看。
- 不改 `activity-log`，也不把例外寫進 `activity_logs`。
- 不記錄 400/401/403/404 等預期業務錯誤。
- 不做效能追蹤、session replay、log 全文搜尋或使用者行為分析。
- 不引入 Sentry 或其他例外 SaaS。
- 不建立完整 admin 帳號/角色系統；本次只用 Basic Auth。
- 不改現有 `/admin/ads`、`/admin` 的畫面設計，只加一個導覽項目與新頁面。
- Demo 頁不讀取真實例外、不寫 DB、不做權限驗證；只使用假資料。
- 不把真實 exception、fingerprint、request id 或任何使用者資料放進 `/demo`。

## Current state

- 專案沒有例外監控、沒有 `instrumentation.ts`、沒有 `error.tsx` / `global-error.tsx`。
- 29 個 API route、51 個 `catch`，幾乎都用 `console.error` 後回傳 500。
- 錯誤被 route 自己 catch，Next.js 的 `onRequestError` 收不到，因此不能只靠自動掛鉤。
- `/admin` 與 `/api/admin/*` 目前沒有權限檢查。
- 專案已有 Prisma / Postgres，沒有 Email 服務。
- 既有 `activity_logs` 是業務異動紀錄，不是例外 log。

## Approaches considered

1. **自動掛鉤＋補齊 API catch（採用）** — `onRequestError` 當安全網，`apiError()` 覆蓋被 catch 的 5xx，client 用 instrumentation 與 error boundary。
2. 只做自動掛鉤 — 改動最少，但現有 API 的錯誤幾乎收不到。
3. 攔截 `console.error` — 零 route 改動，但脆弱、格式不一、容易重複與噪音。

採用 1。第一階段先建立資料層、捕捉、告警、後台與權限；第二階段再將 API route 全面接上。

## Architecture

```text
Server unhandled ── instrumentation.ts onRequestError ─┐
API 5xx ─────────── apiError() ────────────────────────┤
Client unhandled ── instrumentation-client.ts ────────┤
React render error ─ error.tsx / global-error.tsx ────┤
                                                       ▼
                                              reportException()
                                         normalize → sanitize → fingerprint
                                                       │
                                                       ▼
                                        ExceptionLog upsert (Postgres)
                                                       │
                                         claim alert (lastAlertedAt)
                                                       │
                                                       ▼
                                          Resend minimal email
```

### Capture layers

| 來源 | 檔案 | 說明 |
|---|---|---|
| Server 未捕捉例外 | `instrumentation.ts` | `onRequestError`；作為安全網，不取代 `apiError()`；用 dynamic import 載入 Prisma reporter，且 `NEXT_RUNTIME === "nodejs"` 才執行 |
| API 5xx | `lib/monitoring/api-error.ts` | 在既有 catch 中呼叫；等待 DB 寫入後回傳原本的 JSON 錯誤 |
| Browser 未捕捉例外 | `instrumentation-client.ts` | `error` 與 `unhandledrejection`；只回報同源或無檔案來源的錯誤 |
| React render error | `app/error.tsx`、`app/global-error.tsx` | 顯示 fallback，並用 `reportClientException()` 回報；`global-error.tsx` 需自帶 `<html>` / `<body>` |
| Client 上報 helper | `lib/monitoring/client.ts` | `reportClientException()`：組 payload、`fetch("/api/client-errors", { keepalive: true })` |
| Client API 回報 | `app/api/client-errors/route.ts` | 接收前端錯誤，驗證、限流、清洗後寫入 |

### Reporting pipeline

`reportException(error, context)` 的責任：

1. 將任何 thrown value 轉成 `{ name, message, stack }`。
2. 清洗 message、stack、context。
3. 計算 fingerprint。
4. 以 `(fingerprint, environment)` upsert `ExceptionLog`：
   - 新資料：`occurrences = 1`、`firstSeenAt = now`、`lastSeenAt = now`。
   - 已存在：`occurrences += 1`、更新 `lastSeenAt`、更新最後一次的 route/status/context。
5. 判斷是否告警；告警失敗不影響回傳。
6. 永不 throw；內部錯誤只寫 `console.error`。

`apiError()` 會 `await reportException()` 後才回傳，確保 serverless function 結束前 DB 寫入完成。Email 寄送也在 `reportException()` 內完成，但用 5 秒 timeout，失敗只記錄。

## Data model

新增 Prisma model，不建立 User/Project 關聯，避免使用者或專案刪除後紀錄消失。

```prisma
model ExceptionLog {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  fingerprint   String
  source        String   // server | client
  level         String   @default("error") // error | warning | fatal
  name          String
  message       String
  stack         String?
  context       Json?
  route         String?
  method        String?
  status        Int?
  requestId     String?
  userId        String?
  projectId     String?
  environment   String   // production | preview | development
  occurrences   Int      @default(1)
  firstSeenAt   DateTime @default(now())
  lastSeenAt    DateTime @default(now())
  lastAlertedAt DateTime?
  resolvedAt    DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@unique([fingerprint, environment])
  @@index([lastSeenAt(sort: Desc)])
  @@index([source, lastSeenAt(sort: Desc)])
  @@index([resolvedAt])
  @@map("exception_logs")
}
```

### Field rules

- `message` 最多 2,000 字元；`stack` 最多 8,000 字元；`context` 序列化後最多 8,000 字元。
- `userId` / `projectId` 只在使用者或專案 id 已在當前 scope 時填入，不額外查詢。欄位是 plain string，不做 FK。
- `context` 只允許白名單欄位：`routeType`、`userAgent`、`runtime`、`release`、`tags`、`urlPath`。
- 不儲存 request body、response body、cookie、Authorization header、query string。
- `environment` 取值：`VERCEL_ENV`，沒有時用 `NODE_ENV`，預設 `development`。

## Fingerprint

`fingerprint = sha256(source | name | normalizedMessage | topFrame | routeTemplate)`。

- `routeTemplate` 使用檔案內的固定字串，例如 `/api/projects/[id]/expenses/[expenseId]`，不使用帶 id 的實際 URL。
- `normalizedMessage`：
  - UUID → `<uuid>`
  - email → `<email>`
  - LINE user id（`U` + 32 hex）→ `<line-user>`
  - 長 hex token（32 字元以上）→ `<token>`
  - 連續數字（4 位以上）→ `<n>`
  - 去除前後空白、合併連續空白、截斷 500 字元
- `topFrame`：stack 中第一個包含 `/app/`、`/lib/`、`/components/` 的 frame；沒有時取第一行。
- 沒有 stack 時，只用 `source | name | normalizedMessage | routeTemplate`。
- 同一 fingerprint 在同一環境只會有一列；不同環境分開。

## Sanitization

`sanitize.ts` 必須在寫入 DB 與寄信前執行。

- 遞迴清除 object key 符合 `authorization`、`cookie`、`set-cookie`、`token`、`secret`、`password`、`api[-_]?key`、`signature` 的值。
- `message` 與 `context` 字串值套用 fingerprint 的 redaction 規則（email、LINE id、長 token、長數字）。
- `stack` 只清除 email、LINE id、長 token；**不置換數字**，保留檔案行號供除錯。
- URL 只保留 pathname；移除 query 與 hash。
- 不接受的 context key 直接丟棄，不寫入 `context`。
- 前端不得傳送 cookie、localStorage、sessionStorage、Authorization header。
- Email 只使用清洗後的欄位，且**不包含 message、stack、context、userId、projectId**。

## Alerting

### Trigger

- 只在 `environment === "production"` 寄信。
- 只寄 `level === "error"` 或 `"fatal"`；`warning` 只寫 DB。
- 同一 fingerprint 的告警節流：預設 30 分鐘（`ALERT_THROTTLE_MINUTES`）。
- 節流以 DB 條件更新實作：
  1. `updateMany` where `id`、`lastAlertedAt` 為 null 或早於 cutoff，data 設 `lastAlertedAt = now`。
  2. 只有 `count === 1` 時寄信。
  3. 這樣多個 serverless instance 同時發生時，最多只有一個寄出。

### Email content

寄送對象只有 `ALERT_EMAIL_TO`。內容最小化：

```text
[Wander Wallet][production] TypeError @ /api/projects/[id]/expenses

發生次數：5
第一次：2026-11-30 10:12:03
最後一次：2026-11-30 10:20:41
狀態：500
Request ID：...

查看詳情：https://<app>/admin/exceptions?q=<fingerprint>
```

不包含 message、stack、使用者 id、專案 id、支出內容或 token。

### Resend

- 使用 HTTP API `POST https://api.resend.com/emails`，不新增 SDK 依賴。
- 環境變數：`RESEND_API_KEY`、`ALERT_EMAIL_TO`、`ALERT_EMAIL_FROM`。
- Timeout 5 秒；失敗只寫 `console.error`，不重試。
- 寄件網域先用 Resend 測試網域寄給自己；正式使用時再驗證自有網域。

## Admin authentication

新增 `proxy.ts` 保護 `/admin/:path*` 與 `/api/admin/:path*`。Next.js 16 已將 `middleware.ts` 改名為 `proxy.ts`，且 Proxy 預設使用 Node.js runtime。

- 使用 HTTP Basic Auth，帳密來自 `ADMIN_USER` / `ADMIN_PASSWORD`。
- 任一個環境變數缺少或為空時，**fail closed**：回傳 401，不允許存取。
- 使用固定時間比較避免明顯的 timing side channel。
- 成功後 `NextResponse.next()`；失敗回傳 `401` 與 `WWW-Authenticate: Basic realm="Wander Wallet Admin"`。
- 同時為所有非靜態請求產生 `x-request-id`（UUID），放進 request 與 response header，供例外關聯。
- Proxy matcher 需涵蓋所有頁面與 API，但排除 `_next/static`、`_next/image`、favicon 與常見靜態圖片；Basic Auth 只套用在 `/admin` 與 `/api/admin` 前綴。
- 既有 `/api/admin/ads`、`/api/admin/stats` 會一併受到保護。

## Request correlation

- Proxy 產生 `x-request-id`，request 與 response 都帶。
- `apiError()` 從 request header 取得 request id。
- Client 錯誤使用 `crypto.randomUUID()` 產生 `requestId`，隨上報 body 送出。
- `requestId` 只用於關聯，不參與 fingerprint，避免同一錯誤因 request id 不同而分組失敗。

## API

### `POST /api/client-errors`

- 公開端點，不需要登入；若 request 有有效 JWT，附上 `userId`。
- Body 以 Zod 驗證：

```ts
{
  name: string max 200
  message: string max 2000
  stack?: string max 8000
  route?: string max 500
  requestId?: string max 100
  context?: {
    userAgent?: string max 500
    release?: string max 100
    urlPath?: string max 500
  }
}
```

- Body 超過 32 KB 直接拒絕。
- 只接受 `application/json`。
- 以 IP 為單位限流：每個 instance 每分鐘 20 次。這是 serverless 的近似限流，DB unique 仍可防止重複列。
- 無論成功與否回傳 `204`，避免洩漏內部狀態。
- 回應加上 `Cache-Control: no-store`。

### `GET /api/admin/exceptions`

Query：

- `q`：搜尋 `name` / `message` / `route` / `fingerprint`（Email 連結用 `?q=<fingerprint>`）
- `source`：`server` / `client`
- `status`：`open` / `resolved`
- `level`：`error` / `warning` / `fatal`
- `limit`：預設 50，最大 100
- `offset`：預設 0

回傳：

```ts
{
  items: ExceptionLog[],
  total: number
}
```

依 `lastSeenAt desc` 排序。

### `GET /api/admin/exceptions/[id]`

回傳單筆完整資料，包含 `stack` 與 `context`。

### `PATCH /api/admin/exceptions/[id]`

Body：

```ts
{ resolved: boolean }
```

`resolved = true` 設 `resolvedAt = now`；`false` 設為 `null`。

### `GET /api/cron/cleanup-exceptions`

- 需要 `Authorization: Bearer ${CRON_SECRET}`。
- 刪除 `lastSeenAt < now - EXCEPTION_RETENTION_DAYS` 的紀錄，預設 90 天。
- 回傳 `{ deleted: number }`。

## Demo preview（Phase 0）

先做一個免登入、假資料的預覽頁，確認畫面與動線後再接真實 API。

### 路由與外殼

- 新增 `app/demo/admin/layout.tsx`，使用與 `/admin` 共用的 `AdminShell`。
- 側邊欄項目：
  - 儀表板 → `/admin`（現有後台）
  - 廣告管理 → `/admin/ads`（現有後台，依使用者選擇直接連過去）
  - 例外紀錄 → `/demo/admin/exceptions`（Demo）
- Demo 外殼頂部顯示「Demo 預覽・假資料」標示；不顯示登入帳密或真實環境資訊。
- `/demo` 是公開區域，**只能放假資料**。

### 共用元件

- 新增 `components/admin/admin-shell.tsx`：抽出 `app/admin/layout.tsx` 的側邊欄、mobile header、active 狀態與內容區。
- `app/admin/layout.tsx` 改為使用 `AdminShell`，廣告頁行為與視覺不變。
- 新增 `components/admin/exceptions/exceptions-view.tsx`：純呈現元件，接收 `items`、`onResolve` 等 props。
- `app/demo/admin/exceptions/page.tsx` 傳入假資料；未來的 `app/admin/exceptions/page.tsx` 傳入 API 資料，兩者共用同一個 view。

### Demo 資料

新增 `app/demo/admin/exceptions/fixtures.ts`，提供 8 筆假資料，涵蓋：

- `source`：server / client
- `level`：error / warning / fatal
- `status`：open / resolved
- 不同 route、method、status
- 不同 `occurrences`、`firstSeenAt`、`lastSeenAt`
- 範例 stack 與 context

### Demo 行為

- 搜尋、來源/狀態篩選、開啟詳情、標記已處理都在記憶體中操作。
- 重新整理後回到初始假資料；不呼叫 `/api`、不寫 DB。
- 不顯示「寄送 Email」按鈕，也不串接 Resend。
- `app/demo/page.tsx` 新增「後台」群組，連結 `/demo/admin/exceptions`，說明「與廣告管理同一後台；假資料」。

## Admin UI

新增 `app/admin/exceptions/page.tsx`，沿用 `/admin` 現有的 Tailwind/slate 視覺，不引入 v2 樣式。

- 重用 `components/admin/exceptions/exceptions-view.tsx` 與 `AdminShell`，確保與 demo 預覽一致。
- Demo 的假資料由 API 回傳的 `items` 取代；其餘互動邏輯不變。

- 頁面讀取 `?q=` 作為初始搜尋字串，讓 Email 連結可以直接定位到該 fingerprint。
- 列表欄位：最後發生時間、來源、錯誤名稱、route、次數、狀態。
- 篩選：搜尋、來源、狀態（未處理/已處理）。
- 點擊列開啟右側或下方詳情：
  - name、message
  - stack（`<pre>`，可捲動）
  - context（格式化 JSON）
  - firstSeenAt、lastSeenAt、occurrences、requestId
  - 「標記已處理 / 取消已處理」按鈕
- 空狀態顯示「目前沒有例外紀錄」。
- 載入中顯示 skeleton 或文字。
- 錯誤時顯示可重試訊息。
- `app/admin/layout.tsx` 導覽新增「例外紀錄」，連結 `/admin/exceptions`。

## API integration

### `apiError()`

```ts
interface ApiErrorOptions {
  message: string
  route: string
  method: string
  request?: Request
  status?: number
  level?: "error" | "warning"
  notify?: boolean
  context?: Record<string, unknown>
}

export async function apiError(
  error: unknown,
  options: ApiErrorOptions
): Promise<NextResponse>
```

- 預設 `status = 500`、`level = "error"`、`notify = true`。
- 保留 `console.error` 行為（在 `reportException` 內）。
- 回傳 `NextResponse.json({ error: options.message }, { status })`，與原本回應格式一致。

### 要修改的 route

以下 27 個檔案中，約 40 個會回 5xx 的 catch 改成 `apiError()`：

- `app/api/admin/ads/route.ts`
- `app/api/admin/ads/[id]/route.ts`
- `app/api/admin/stats/route.ts`
- `app/api/ads/route.ts`
- `app/api/auth/liff/route.ts`（只改 500；JSON parse 400 不改）
- `app/api/exchange-rates/route.ts`（502 用 `level: "warning"`、`notify: false`）
- `app/api/expenses/categorize/route.ts`
- `app/api/geocode/route.ts`
- `app/api/image-proxy/route.ts`
- `app/api/projects/route.ts`
- `app/api/projects/[id]/route.ts`
- `app/api/projects/join/route.ts`
- `app/api/projects/[id]/activity-logs/route.ts`
- `app/api/projects/[id]/expenses/route.ts`
- `app/api/projects/[id]/expenses/[expenseId]/route.ts`
- `app/api/projects/[id]/expenses/batch/route.ts`
- `app/api/projects/[id]/members/route.ts`
- `app/api/projects/[id]/members/claim/route.ts`
- `app/api/projects/[id]/memo/route.ts`
- `app/api/projects/[id]/mileage/route.ts`
- `app/api/projects/[id]/settle/route.ts`
- `app/api/receipt/parse/route.ts`
- `app/api/upload/route.ts`
- `app/api/upload/direct/route.ts`
- `app/api/users/profile/route.ts`
- `app/api/voice/parse/route.ts`
- `app/api/voice/transcribe/route.ts`

### 不整合的 catch

- `app/api/ads/track/route.ts`：追蹤失敗回 204，屬正常降級。
- `app/api/fuel-price/route.ts`：外部油價失敗回預設值。
- `app/api/auth/liff/route.ts` 的 JSON parse 400。
- 匯率即時抓取失敗後 fallback 的 catch。
- 400/401/403/404 等業務回應。
- R2 刪圖失敗：直接呼叫 `reportException()`，`level: "warning"`、`notify: false`，不讓主流程失敗。

### Context 填入原則

- 已在 scope 的 `authUser` / `membership` / project id 才填入 `userId` / `projectId`。
- 不為了填 context 額外查詢資料庫。
- 動態 route 使用固定的 route template，例如 `/api/projects/[id]/expenses/[expenseId]`。

## Environment variables

新增到 `.env.example`：

```bash
ADMIN_USER=
ADMIN_PASSWORD=
RESEND_API_KEY=
ALERT_EMAIL_TO=
ALERT_EMAIL_FROM=
ALERT_THROTTLE_MINUTES=30
EXCEPTION_RETENTION_DAYS=90
CRON_SECRET=
NEXT_PUBLIC_APP_URL=
```

- `NEXT_PUBLIC_APP_URL` 用於 Email 後台連結；沒有時 fallback 到 `https://${VERCEL_URL}`。
- 不要在 client bundle 使用 `RESEND_API_KEY`、`ADMIN_PASSWORD`、`CRON_SECRET`。

## Retention

- 預設保留 90 天，以 `lastSeenAt` 計算。
- `vercel.json` 新增每日 cron：`/api/cron/cleanup-exceptions`。
- Cron 使用 `CRON_SECRET` 驗證；Vercel Cron 會帶 `Authorization: Bearer <CRON_SECRET>`。

## Testing

### Unit

- `tests/lib/monitoring/fingerprint.test.ts`
  - UUID、email、LINE id、數字正規化。
  - 相同錯誤得到相同 fingerprint；不同 route 得到不同 fingerprint。
- `tests/lib/monitoring/sanitize.test.ts`
  - 移除 token/cookie/password。
  - 移除 URL query。
  - 截斷長度。
- `tests/lib/monitoring/report.test.ts`
  - 新錯誤建立一列。
  - 重複錯誤 `occurrences` 累加。
  - 30 分鐘內不重複告警。
  - production 才寄信；development 不寄。
  - Email 內容不含 message/stack/userId/projectId。
- `tests/lib/monitoring/api-error.test.ts`
  - 回傳原本 status 與 JSON。
  - 呼叫 `reportException`。
  - `notify: false` 有傳遞。

### API

- `tests/api/client-errors.test.ts`
  - 合法 payload 回 204 並寫入。
  - 缺欄位／超大 body 被拒絕。
  - 限流。
- `tests/api/admin-exceptions.test.ts`
  - 列表搜尋、篩選、分頁。
  - 詳情。
  - 標記已處理／取消。
- `tests/api/cron-cleanup-exceptions.test.ts`
  - 缺 CRON_SECRET 回 401。
  - 刪除超過保留期的資料。

### UI

- `tests/components/admin/exceptions.test.tsx`
  - 列表渲染。
  - 篩選。
  - 詳情開啟。
  - 標記已處理。
  - 空狀態。
- `tests/demo/admin-exceptions.test.tsx`
  - `/demo/admin/exceptions` 渲染 8 筆假資料。
  - 搜尋與篩選。
  - 開啟詳情。
  - 標記已處理只改本地狀態。
  - 不呼叫 `fetch`。
- `tests/components/admin/admin-shell.test.tsx`
  - 側邊欄包含儀表板、廣告管理、例外紀錄。
  - Demo 模式顯示「假資料」標示。
  - 廣告管理連結為 `/admin/ads`；demo 例外連結為 `/demo/admin/exceptions`。

### Manual acceptance

1. 在 development 觸發一個 500，DB 出現一列，不寄信。
2. 重複 5 次，`occurrences = 5`，仍只有一列。
3. production 首次發生收到一封 Email；30 分鐘內再發生不寄。
4. Email 不含 message、stack、userId、projectId。
5. 前端 `throw new Error()` 與未處理 promise rejection 都能在後台看到。
6. 未登入存取 `/admin/exceptions` 與 `/api/admin/exceptions` 回 401。
7. 400/401/403/404 不產生例外紀錄。
8. cleanup cron 刪除超過 90 天的資料。

## Rollout

### Phase 0 — Demo preview

1. 抽出 `components/admin/admin-shell.tsx`，讓 `app/admin/layout.tsx` 改用它；不改廣告頁行為。
2. 新增 `components/admin/exceptions/exceptions-view.tsx`。
3. 新增 `app/demo/admin/layout.tsx`、`app/demo/admin/exceptions/page.tsx`、`app/demo/admin/exceptions/fixtures.ts`。
4. 更新 `app/demo/page.tsx` 增加「後台」群組連結。
5. 補 demo 與 admin shell 測試。
6. 人工確認畫面後，才進 Phase 1。

### Phase 1 — Foundation

1. `prisma/schema.prisma` 新增 `ExceptionLog`，執行 `npx prisma db push`。
2. 新增 `lib/monitoring/{fingerprint,sanitize,report,email,api-error,client}.ts`。
3. 新增 `proxy.ts`（Basic Auth + request id）。
4. 新增 `instrumentation.ts`、`instrumentation-client.ts`、`app/error.tsx`、`app/global-error.tsx`（兩個 error 檔都必須是 client component）。
5. 新增 `app/api/client-errors/route.ts`。
6. 新增 `app/api/admin/exceptions/*` 與 `app/admin/exceptions/page.tsx`（重用 demo 的 `exceptions-view`）。
7. 更新 `app/admin/layout.tsx` 導覽（已由 `AdminShell` 提供）。
8. 更新 `.env.example`、`vercel.json`。

### Phase 2 — API coverage

1. 將 27 個 route 的 5xx catch 改成 `apiError()`。
2. 保留原本的中文錯誤訊息與 status。
3. 不整合預期錯誤與降級路徑。

### Phase 3 — Verification

1. 補齊單元、API、UI 測試。
2. `npm run test:run`
3. `npm run lint`
4. `npm run build`
5. 依 Manual acceptance 實測。

## Risks and mitigations

| 風險 | 對策 |
|---|---|
| 告警風暴 | 同 fingerprint 30 分鐘節流；warning 不寄；只有 production |
| Serverless 多 instance 同時告警 | DB 條件更新 claim，只有一個實例寄出 |
| `onRequestError` 漏掉被 catch 的錯誤 | 以 `apiError()` 覆蓋所有 5xx catch |
| Email 洩漏個資 | Email 不含 message/stack/userId/projectId；只放 route、次數、連結 |
| 前端上報被濫用 | 32 KB 限制、Zod 白名單、每 IP 20/min、DB fingerprint 聚合 |
| Basic Auth 帳密外洩 | 只放 server env；fail closed；建議定期更換 |
| Prisma JSON 欄位差異 | `context` 寫入前 JSON 序列化，讀取時容錯 |
| 例外紀錄無限成長 | 90 天 retention + 每日 cron |
| 影響 API 延遲 | DB upsert 是單一查詢；Email 有 5 秒 timeout 且只在告警時發生 |

## Acceptance criteria

- [ ] `/demo/admin/exceptions` 用 8 筆假資料預覽，且與廣告後台共用同一側邊欄；廣告管理連到 `/admin/ads`。
- [ ] Demo 不呼叫 API、不寫 DB，重新整理後回復初始資料。
- [ ] 正式 `/admin/exceptions` 與 demo 使用同一個 view，畫面一致。
- [ ] API 5xx 會建立或更新一筆 `ExceptionLog`。
- [ ] 相同錯誤只聚合為一列，`occurrences` 正確累加。
- [ ] production 首次發生寄出一封不含敏感資訊的 Email。
- [ ] 30 分鐘內相同錯誤不重複寄信。
- [ ] 前端未捕捉錯誤可在 `/admin/exceptions` 查看。
- [ ] `/admin` 與 `/api/admin/*` 未授權時回 401。
- [ ] 400/401/403/404 不寫入例外紀錄。
- [ ] 超過 90 天的紀錄會被 cleanup cron 刪除。
- [ ] 單元、API、UI 測試通過；lint 與 build 通過。
