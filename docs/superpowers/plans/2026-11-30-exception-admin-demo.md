# Exception Admin Demo (Phase 0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a fake-data exception admin preview at `/demo/admin/exceptions` inside the same admin shell and sidebar as the existing ads admin.

**Architecture:** Extract the existing `/admin` chrome into a reusable `AdminShell`, add a shared presentational `ExceptionsView`, then render it with eight fixtures under `/demo/admin/exceptions`. No API, database, auth, or email in this phase.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind v4, shadcn/ui, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-30-exception-tracking-design.md` (Phase 0 only)

## Global Constraints

- Phase 0 only: no Prisma schema, API route, Resend, middleware, or Basic Auth changes.
- `/demo` is public. Use fake data only; no real exception, user, project, fingerprint, or request id.
- Reuse the existing `/admin` Tailwind/slate visual language; do not use v2 components.
- In demo mode, the sidebar "廣告管理" link must be `/admin/ads`.
- UI copy is Traditional Chinese; code comments are English.
- No new dependencies.
- Use the `@/` import alias.
- Do not stage or commit unrelated worktree changes; stage only the files named in each task.

## Review Focus

- **Demo must not fetch or persist:** a public demo page that accidentally calls `/api` or writes data is the highest-risk failure; assert `fetch` is never called.
- **Nav active state:** `/admin/ads/[id]` must keep "廣告管理" active; `/demo/admin/exceptions` must keep the demo "例外紀錄" active.
- **Filter edge cases:** empty search result must show the empty state, and switching source/status must not leave stale rows.
- **Resolve toggle:** marking resolved/unresolved must update local demo state only, with no persistence.
- **Copy drift:** demo and real page must share `ExceptionsView`; do not fork the UI.

---

### Task 1: Extract AdminShell and add exception navigation

**Files:**
- Create: `components/admin/admin-shell.tsx`
- Modify: `app/admin/layout.tsx`
- Test: `tests/components/admin/admin-shell.test.tsx`

**Interfaces:**
- Consumes: existing `/admin` layout markup and lucide icons.
- Produces: `AdminShell({ children, demo }: { children: React.ReactNode; demo?: boolean })`.
- Real mode nav is unchanged: 儀表板 `/admin`, 廣告管理 `/admin/ads`, 數據分析 `/admin/analytics`, 設定 `/admin/settings`. The real `/admin/exceptions` item is added in Phase 1, so Phase 0 does not create a 404 link in the real admin.
- Demo mode adds 例外紀錄 `/demo/admin/exceptions` after 廣告管理 and renders the exact text `Demo 預覽・假資料`.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { usePathname } from "next/navigation"

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }))

import { AdminShell } from "@/components/admin/admin-shell"

describe("AdminShell", () => {
  beforeEach(() => {
    vi.mocked(usePathname).mockReturnValue("/admin/ads")
  })

  it("keeps the real admin nav unchanged in Phase 0", () => {
    render(
      <AdminShell>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /廣告管理/ })).toHaveAttribute("href", "/admin/ads")
    expect(screen.queryByRole("link", { name: /例外紀錄/ })).not.toBeInTheDocument()
  })

  it("adds the demo exception route next to ads and marks fake data", () => {
    vi.mocked(usePathname).mockReturnValue("/demo/admin/exceptions")

    render(
      <AdminShell demo>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /廣告管理/ })).toHaveAttribute("href", "/admin/ads")
    expect(screen.getByRole("link", { name: /例外紀錄/ })).toHaveAttribute("href", "/demo/admin/exceptions")
    expect(screen.getByText("Demo 預覽・假資料")).toBeInTheDocument()
  })

  it("marks a nested ads route active", () => {
    vi.mocked(usePathname).mockReturnValue("/admin/ads/abc")

    render(
      <AdminShell>
        <p>content</p>
      </AdminShell>
    )

    expect(screen.getByRole("link", { name: /廣告管理/ })).toHaveAttribute("aria-current", "page")
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/components/admin/admin-shell.test.tsx`

Expected: FAIL because `@/components/admin/admin-shell` does not exist.

- [ ] **Step 3: Implement `AdminShell`**

Move the existing sidebar, mobile header, overlay, and content wrapper from `app/admin/layout.tsx` into `components/admin/admin-shell.tsx`. Keep the existing classes and behavior. Add `"use client"` because the shell uses `usePathname` and state. In demo mode only, add the `Bug` icon and the "例外紀錄" item after "廣告管理"; real mode keeps the Phase 0 nav unchanged. Use this active rule:

```ts
const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`))
```

When `demo` is true, render `Demo 預覽・假資料` in the sidebar header and point "例外紀錄" at `/demo/admin/exceptions`. Keep "廣告管理" at `/admin/ads` in both modes. Do not add an `/admin/exceptions` link to the real admin in Phase 0.

- [ ] **Step 4: Replace `app/admin/layout.tsx` with the shared shell**

```tsx
import type { ReactNode } from "react"
import { AdminShell } from "@/components/admin/admin-shell"

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run tests/components/admin/admin-shell.test.tsx`

Expected: PASS (3 tests: real nav unchanged, demo nav, nested ads active).

- [ ] **Step 6: Commit**

```bash
git add components/admin/admin-shell.tsx app/admin/layout.tsx tests/components/admin/admin-shell.test.tsx
git commit -m "refactor(admin): extract shared admin shell"
```

---

### Task 2: Build the shared ExceptionsView and fixtures

**Files:**
- Create: `components/admin/exceptions/types.ts`
- Create: `components/admin/exceptions/exceptions-view.tsx`
- Create: `app/demo/admin/exceptions/fixtures.ts`
- Test: `tests/components/admin/exceptions.test.tsx`

**Interfaces:**
- Produces:
  - `type ExceptionSource = "server" | "client"`.
  - `type ExceptionLevel = "error" | "warning" | "fatal"`.
  - `interface ExceptionItem` with: `id`, `fingerprint`, `source`, `level`, `name`, `message`, `stack`, `context`, `route`, `method`, `status`, `requestId`, `userId`, `projectId`, `environment`, `occurrences`, `firstSeenAt`, `lastSeenAt`, `lastAlertedAt`, `resolvedAt`.
  - `ExceptionsView({ items, initialQuery, loading, onResolve })`.
  - `EXCEPTION_FIXTURES: ExceptionItem[]` with exactly 8 entries, ids `ex-1` through `ex-8`.
- Required test ids:
  - Each row: `data-testid="exception-row-<id>"`.
  - Detail panel: `data-testid="exception-detail"`.
  - Stack: `data-testid="exception-stack"`.
  - Context: `data-testid="exception-context"`.
- Required accessible labels:
  - Search placeholder: `搜尋錯誤名稱、訊息或 route`.
  - Source select: `aria-label="來源"`.
  - Status select: `aria-label="狀態"`.
  - Resolve button: `標記已處理` when open, `取消已處理` when resolved.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { ExceptionsView } from "@/components/admin/exceptions/exceptions-view"
import { EXCEPTION_FIXTURES } from "@/app/demo/admin/exceptions/fixtures"

describe("ExceptionsView", () => {
  it("renders every fixture row", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    expect(screen.getAllByTestId(/^exception-row-/)).toHaveLength(EXCEPTION_FIXTURES.length)
  })

  it("filters by search, source and status", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    fireEvent.change(screen.getByPlaceholderText("搜尋錯誤名稱、訊息或 route"), {
      target: { value: "Prisma" },
    })
    expect(screen.getByTestId("exception-row-ex-3")).toBeInTheDocument()
    expect(screen.queryByTestId("exception-row-ex-1")).not.toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText("搜尋錯誤名稱、訊息或 route"), {
      target: { value: "" },
    })
    fireEvent.change(screen.getByLabelText("來源"), { target: { value: "client" } })
    expect(screen.queryByTestId("exception-row-ex-1")).not.toBeInTheDocument()
    expect(screen.getByTestId("exception-row-ex-2")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("狀態"), { target: { value: "resolved" } })
    expect(screen.getByTestId("exception-row-ex-4")).toBeInTheDocument()
    expect(screen.queryByTestId("exception-row-ex-2")).not.toBeInTheDocument()
  })

  it("opens details and resolves an item", () => {
    const onResolve = vi.fn()
    render(<ExceptionsView items={EXCEPTION_FIXTURES} onResolve={onResolve} />)

    fireEvent.click(screen.getByTestId("exception-row-ex-1"))

    expect(screen.getByTestId("exception-detail")).toHaveTextContent(
      "Cannot read properties of undefined"
    )
    expect(screen.getByTestId("exception-stack")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "標記已處理" }))
    expect(onResolve).toHaveBeenCalledWith("ex-1", true)
  })

  it("shows the empty state when filters match nothing", () => {
    render(<ExceptionsView items={EXCEPTION_FIXTURES} />)

    fireEvent.change(screen.getByPlaceholderText("搜尋錯誤名稱、訊息或 route"), {
      target: { value: "no-such-error" },
    })

    expect(screen.getByText("目前沒有例外紀錄")).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/components/admin/exceptions.test.tsx`

Expected: FAIL because the view and fixtures do not exist.

- [ ] **Step 3: Define types and fixtures**

Create `types.ts` with the `ExceptionItem`, `ExceptionSource`, and `ExceptionLevel` exports. Create 8 fixtures covering:

- `ex-1`: server/error/open, `TypeError`, message starts with `Cannot read properties of undefined`, route `/api/projects/[id]/expenses`, `occurrences: 12`, non-empty stack.
- `ex-2`: client/error/open, `ChunkLoadError`, route `/projects/[id]/expenses`, `occurrences: 3`.
- `ex-3`: server/fatal/open, `PrismaClientKnownRequestError`, message contains `Prisma`, route `/api/projects/[id]/settle`, `occurrences: 1`.
- `ex-4`: client/warning/resolved, `AbortError`, route `/projects/[id]/overview`, `occurrences: 24`.
- `ex-5`: server/warning/resolved, route `/api/exchange-rates`, `status: 502`.
- `ex-6`: server/error/open, `ZodError`, route `/api/voice/parse`, non-empty stack.
- `ex-7`: client/error/open, `TypeError`, route `/projects/[id]/activity-logs`, `occurrences: 7`.
- `ex-8`: server/fatal/resolved, `Error`, route `/api/receipt/parse`, `occurrences: 2`.

Use fixed ISO timestamps and fake/null `userId`/`projectId`; do not put real-looking personal data in fixtures.

- [ ] **Step 4: Implement `ExceptionsView`**

Client component. Keep internal state for `query`, `source`, `status`, and `selectedId` (initial `null`). Filter items with `useMemo`:

- Search is case-insensitive and matches `name`, `message`, or `route`.
- `source` defaults to `"all"`; options `all`, `server`, `client`.
- `status` defaults to `"all"`; options `all`, `open`, `resolved`.
- Clicking a row sets `selectedId`; the detail panel shows name, message, stack, context, route/method/status, timestamps, occurrences, and request id when present.
- If `onResolve` is provided, show the resolve button for the selected item. Call `onResolve(id, true)` when open and `onResolve(id, false)` when resolved.
- If no rows match, render `目前沒有例外紀錄`.
- If `loading` is true, render three skeleton cards instead of the list.

Use the existing `Card`, `CardContent`, `Badge`, `Button`, `Input`, and `Skeleton` components. Use a two-column layout on large screens: list on the left, detail on the right.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run tests/components/admin/exceptions.test.tsx`

Expected: PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add components/admin/exceptions/types.ts components/admin/exceptions/exceptions-view.tsx app/demo/admin/exceptions/fixtures.ts tests/components/admin/exceptions.test.tsx
git commit -m "feat(admin): add shared exception list view"
```

---

### Task 3: Add the demo admin route and index link

**Files:**
- Create: `app/demo/admin/layout.tsx`
- Create: `app/demo/admin/exceptions/page.tsx`
- Modify: `app/demo/page.tsx`
- Modify: `tests/demo/demo-index.test.tsx`
- Test: `tests/demo/admin-exceptions.test.tsx`

**Interfaces:**
- Consumes: `AdminShell({ demo: true })`, `ExceptionsView`, `EXCEPTION_FIXTURES`, `ExceptionItem`.
- Produces: `DemoAdminLayout({ children })` and `DemoExceptionsPage()`.
- `DemoExceptionsPage` holds fixtures in local state so "標記已處理" toggles in memory only.

- [ ] **Step 1: Write the failing demo test**

```tsx
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import DemoExceptionsPage from "@/app/demo/admin/exceptions/page"

describe("demo exception admin", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("renders fixture exceptions without fetching", () => {
    render(<DemoExceptionsPage />)

    expect(screen.getAllByTestId(/^exception-row-/)).toHaveLength(8)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it("resolves an item locally", () => {
    render(<DemoExceptionsPage />)

    fireEvent.click(screen.getByTestId("exception-row-ex-1"))
    fireEvent.click(screen.getByRole("button", { name: "標記已處理" }))

    expect(screen.getByRole("button", { name: "取消已處理" })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/demo/admin-exceptions.test.tsx`

Expected: FAIL because the demo page does not exist.

- [ ] **Step 3: Implement the demo admin layout and page**

`app/demo/admin/layout.tsx`:

```tsx
import type { ReactNode } from "react"
import { AdminShell } from "@/components/admin/admin-shell"

export default function DemoAdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell demo>{children}</AdminShell>
}
```

`app/demo/admin/exceptions/page.tsx` is a client component. Initialize `items` from `EXCEPTION_FIXTURES`, pass them to `ExceptionsView`, and implement `onResolve` by updating the matching item's `resolvedAt` to `new Date().toISOString()` or `null`. Do not call `fetch`. Render a short note above the view: `以下為假資料，不會寫入資料庫。`

- [ ] **Step 4: Add the demo index link**

In `app/demo/page.tsx`, add a new group after the existing groups:

```ts
{
  title: "後台",
  note: "管理與監控",
  items: [
    {
      href: "/demo/admin/exceptions",
      label: "例外紀錄",
      desc: "與廣告管理同一後台；假資料預覽",
    },
  ],
}
```

In `tests/demo/demo-index.test.tsx`, add `/demo/admin/exceptions` to `ROUTES`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run tests/demo/admin-exceptions.test.tsx tests/demo/demo-index.test.tsx`

Expected: PASS (3 tests total).

- [ ] **Step 6: Commit**

```bash
git add app/demo/admin/layout.tsx app/demo/admin/exceptions/page.tsx app/demo/page.tsx tests/demo/demo-index.test.tsx tests/demo/admin-exceptions.test.tsx
git commit -m "feat(demo): add exception admin preview"
```

---

### Task 4: Verify Phase 0 end to end

**Files:** none.

- [ ] **Step 1: Run the targeted suite**

Run: `npx vitest run tests/components/admin/admin-shell.test.tsx tests/components/admin/exceptions.test.tsx tests/demo/admin-exceptions.test.tsx tests/demo/demo-index.test.tsx`

Expected: PASS.

- [ ] **Step 2: Run the full suite**

Run: `npx vitest run`

Expected: PASS. If pre-existing unrelated failures appear, record them and do not fix them in this task.

- [ ] **Step 3: Run lint and build**

Run: `npm run lint`

Run: `npm run build`

Expected: both exit 0.

- [ ] **Step 4: Manual check**

Run: `npm run dev`, open `http://localhost:3000/demo/admin/exceptions` (no trailing comma).

Confirm:

1. The page loads inside the admin shell.
2. The sidebar shows 儀表板、廣告管理、例外紀錄、數據分析、設定.
3. 廣告管理 navigates to `/admin/ads`.
4. The demo badge says `Demo 預覽・假資料`.
5. Search, source/status filters, detail panel, and resolve toggle work.
6. Reloading resets the fixture state.

- [ ] **Step 5: Commit any verification-only fixes**

Only if the verification steps required a change, stage only the files changed by that fix and commit with a focused message. Otherwise leave the pre-existing worktree changes untouched and unstaged.
