# SEO 基礎建設與內容頁 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓 Google 能正確收錄 Wander Wallet，並新增 3 篇可被長尾關鍵字找到的 `/guide` 教學頁。

**Architecture:** 先把網址與 metadata 集中到 `lib/seo/`（`site.ts` 常數、`metadata.ts` builder、`guides.ts` 文章清單），再讓 `layout.tsx` / `sitemap.ts` / `robots.ts` / JSON-LD 都吃同一份來源；接著新增 `/guide` 靜態頁面與共用版型元件，最後用首頁「延伸閱讀」把內部連結接起來。

**Tech Stack:** Next.js 16 App Router（server components）、TypeScript、Vitest + Testing Library、sharp（僅產圖用）

**Spec:** `docs/superpowers/specs/2026-12-01-seo-foundation-design.md`

## Global Constraints

- 文案一律繁體中文（zh-TW）；程式碼註解英文。
- 不新增 runtime 依賴。`sharp` 只作為 devDependency 給產圖腳本用。
- 不修改 `/projects`、`/api`、`/admin` 的任何行為。
- 站台網址只能從 `lib/seo/site.ts` 取得；其他檔案不可再出現 `wander-wallet-app.vercel.app` 字面值。
- 未設定 `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` 時，HTML 不可出現任何 `google-site-verification` meta（即使是空 content）。
- sitemap 不可包含 `#` fragment URL，也不可有重複 URL。
- 每個 `/guide` 頁面的 canonical 必須是自己的路徑，不是 `/`。
- 內容頁必須被視為公開路由（否則 `AuthGate` 會顯示登入畫面給 Googlebot）。
- 遵循既有測試慣例：`tests/**/*.test.ts(x)`、jsdom、`@/` alias。
- Commit 訊息用 conventional commits，只 add 該任務的檔案。

## Review Focus

- **未設定環境變數的部署**：`NEXT_PUBLIC_SITE_URL` 與 `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` 都未設定時，build 與頁面仍必須正常，canonical 落到預設 vercel 網域，且不輸出空驗證 meta。
- **Googlebot 視角的 `/guide`**：`/guide` 與 `/guide/*` 若仍被 `AuthGate` 攔下，預渲染 HTML 會是載入畫面，等於內容不存在。必須加入 `PUBLIC_PREFIXES` 並以測試釘住。
- **canonical 汙染**：所有 `/guide/*` 若共用首頁 canonical，會被 Google 視為重複內容。
- **sitemap 品質**：殘留 hash URL 或重複條目會讓 sitemap 被判定品質低落。
- **結構化資料政策**：任何虛構的 `aggregateRating` 必須完全移除，否則有手動處分風險。

---

### Task 1: 站台常數與 metadata builder

**Files:**
- Create: `lib/seo/site.ts`
- Create: `lib/seo/metadata.ts`
- Test: `tests/lib/seo/site.test.ts`
- Test: `tests/lib/seo/metadata.test.ts`

**Interfaces:**
- Produces: `SITE_URL: string`（去掉結尾斜線）、`SITE_NAME: string`、`SITE_TAGLINE: string`、`DEFAULT_DESCRIPTION: string`、`DEFAULT_KEYWORDS: string[]`、`GOOGLE_SITE_VERIFICATION: string | undefined`、`absoluteUrl(path?: string): string`
- Produces: `rootMetadata(): Metadata`、`guideMetadata(input: { title: string; description: string; path: string; publishedAt: string; updatedAt?: string }): Metadata`、`NO_INDEX_METADATA: Metadata`

- [ ] **Step 1: Write the failing tests**

`tests/lib/seo/site.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from "vitest"
import { SITE_URL, SITE_NAME, absoluteUrl } from "@/lib/seo/site"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("site constants", () => {
  it("exposes the brand name", () => {
    expect(SITE_NAME).toBe("Wander Wallet")
  })

  it("builds absolute urls for root, with and without slashes", () => {
    expect(absoluteUrl()).toBe(SITE_URL)
    expect(absoluteUrl("/")).toBe(SITE_URL)
    expect(absoluteUrl("guide")).toBe(`${SITE_URL}/guide`)
    expect(absoluteUrl("/guide/travel-split-bill")).toBe(`${SITE_URL}/guide/travel-split-bill`)
  })

  it("trims trailing slashes from NEXT_PUBLIC_SITE_URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com///")
    vi.resetModules()
    const site = await import("@/lib/seo/site")
    expect(site.SITE_URL).toBe("https://example.com")
  })

  it("falls back to the vercel domain and leaves verification undefined", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", "  ")
    vi.resetModules()
    const site = await import("@/lib/seo/site")
    expect(site.SITE_URL).toBe("https://wander-wallet-app.vercel.app")
    expect(site.GOOGLE_SITE_VERIFICATION).toBeUndefined()
  })
})
```

`tests/lib/seo/metadata.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from "vitest"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("rootMetadata", () => {
  it("omits verification when the env var is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", "")
    vi.resetModules()
    const { rootMetadata } = await import("@/lib/seo/metadata")
    expect(rootMetadata().verification).toBeUndefined()
  })

  it("includes google verification when the env var is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", "abc123")
    vi.resetModules()
    const { rootMetadata } = await import("@/lib/seo/metadata")
    expect(rootMetadata().verification).toEqual({ google: "abc123" })
  })

  it("keeps canonical, og image and drops the fake twitter handle", async () => {
    const { rootMetadata } = await import("@/lib/seo/metadata")
    const metadata = rootMetadata()
    expect(metadata.alternates?.canonical).toBe("/")
    expect(metadata.openGraph?.images).toEqual([
      expect.objectContaining({ url: "/og-image.png", width: 1200, height: 630 }),
    ])
    expect(metadata.twitter).not.toHaveProperty("creator")
  })
})

describe("guideMetadata", () => {
  it("sets per-page canonical, title and article openGraph", async () => {
    const { guideMetadata } = await import("@/lib/seo/metadata")
    const metadata = guideMetadata({
      title: "旅遊分帳怎麼算",
      description: "範例說明",
      path: "/guide/travel-split-bill",
      publishedAt: "2026-12-01",
    })
    expect(metadata.title).toBe("旅遊分帳怎麼算")
    expect(metadata.alternates?.canonical).toBe("/guide/travel-split-bill")
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      url: "/guide/travel-split-bill",
      publishedTime: "2026-12-01",
    })
  })

  it("falls back to publishedAt for modifiedTime", async () => {
    const { guideMetadata } = await import("@/lib/seo/metadata")
    const metadata = guideMetadata({
      title: "t",
      description: "d",
      path: "/guide/x",
      publishedAt: "2026-12-01",
    })
    expect(metadata.openGraph).toMatchObject({ modifiedTime: "2026-12-01" })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/lib/seo`
Expected: FAIL — `Cannot find module '@/lib/seo/site'`.

- [ ] **Step 3: Implement `lib/seo/site.ts`**

```ts
const DEFAULT_SITE_URL = "https://wander-wallet-app.vercel.app"

/** Trailing slash in a base URL produces `//` in every canonical link. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL).replace(/\/+$/, "")
export const SITE_NAME = "Wander Wallet"
export const SITE_TAGLINE = "旅遊分帳神器"
export const DEFAULT_DESCRIPTION = "免費旅行分帳工具！輕鬆記錄旅遊支出，自動計算誰該付誰多少錢。支援多人分帳、多幣別、AI 發票辨識、語音記帳。在 LINE 群組中一鍵分享，讓出遊不再為錢煩惱。"
export const DEFAULT_KEYWORDS = [ /* copy the existing list from app/layout.tsx unchanged */ ]
export const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined

export function absoluteUrl(path = "/"): string {
  if (path === "/") return SITE_URL
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}
```

- [ ] **Step 4: Implement `lib/seo/metadata.ts`**

`rootMetadata()` returns the same shape currently in `app/layout.tsx` with these changes: `metadataBase: new URL(SITE_URL)`, `alternates.canonical: "/"`, `alternates.languages["zh-TW"]: absoluteUrl("/")`, `openGraph.url: SITE_URL`, `openGraph.title` unchanged, `appLinks.web.url: SITE_URL`, twitter has no `creator`, and `verification` is spread in only when `GOOGLE_SITE_VERIFICATION` is defined.

`guideMetadata()` returns `{ title, description, alternates: { canonical: input.path }, openGraph: { type: "article", title, description, url: input.path, images: [{ url: "/og-image.png", width: 1200, height: 630 }], publishedTime: input.publishedAt, modifiedTime: input.updatedAt ?? input.publishedAt }, twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] } }`.

`NO_INDEX_METADATA` is `{ robots: { index: false, follow: false } }`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/lib/seo`
Expected: PASS (6 tests).

- [ ] **Step 6: Commit**

```bash
git add lib/seo/site.ts lib/seo/metadata.ts tests/lib/seo/site.test.ts tests/lib/seo/metadata.test.ts
git commit -m "feat(seo): add site constants and metadata builders"
```

---

### Task 2: 讓 `app/layout.tsx` 使用 builder 並移除假驗證碼

**Files:**
- Modify: `app/layout.tsx:1-123`（metadata 區塊）
- Verification: 不需要新增測試檔；此任務的正確性由 Task 1 的 builder 測試加上 Step 3 的 build 輸出檢查覆蓋。

**Interfaces:**
- Consumes: `rootMetadata()` from Task 1.
- Produces: 根 layout 不再有硬編碼網址。

- [ ] **Step 1: 替換 metadata 區塊**

`app/layout.tsx` 的 `export const metadata: Metadata = {...}` 整段改成：

```ts
import { rootMetadata } from "@/lib/seo/metadata"

export const metadata = rootMetadata()
```

`viewport` 與 `RootLayout` 內容維持不變，移除不再使用的 `Metadata` 型別 import。

- [ ] **Step 2: 確認沒有任何硬編碼網址殘留**

Run: `grep -rn "wander-wallet-app.vercel.app" app components lib`
Expected: 只剩 `lib/seo/site.ts` 的 `DEFAULT_SITE_URL`。

- [ ] **Step 3: Build 後檢查實際 HTML**

Run: `npm run build`
Expected: build 成功。接著：

Run: `grep -o 'rel="canonical" href="[^"]*"' .next/server/app/index.html`
Expected: `rel="canonical" href="https://wander-wallet-app.vercel.app/"`
Run: `grep -c "google-site-verification" .next/server/app/index.html`
Expected: `0`

- [ ] **Step 4: 跑既有測試確保沒破壞**

Run: `npm run test:run`
Expected: 全綠（既有測試不受影響）。

- [ ] **Step 5: Commit**

```bash
git add app/layout.tsx
git commit -m "fix(seo): drive root metadata from site constants and drop placeholder verification"
```

---

### Task 3: 修 JSON-LD 並新增 Article schema

**Files:**
- Modify: `components/seo/json-ld.tsx`
- Test: `tests/components/seo/json-ld.test.tsx`

**Interfaces:**
- Consumes: `SITE_URL`, `absoluteUrl` from Task 1。
- Produces: `ArticleJsonLd({ title, description, path, publishedAt, updatedAt? }: { title: string; description: string; path: string; publishedAt: string; updatedAt?: string })`。

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { OrganizationJsonLd, WebApplicationJsonLd, ArticleJsonLd, BreadcrumbJsonLd } from "@/components/seo/json-ld"

function readSchema(container: HTMLElement, index = 0) {
  const scripts = container.querySelectorAll('script[type="application/ld+json"]')
  return JSON.parse(scripts[index].innerHTML)
}

describe("json-ld", () => {
  it("points the organization logo at the real icon path", () => {
    const { container } = render(<OrganizationJsonLd />)
    expect(readSchema(container).logo).toMatch(/\/icons\/icon-512x512\.png$/)
  })

  it("never ships a fabricated aggregate rating", () => {
    const { container } = render(<WebApplicationJsonLd />)
    const schema = readSchema(container)
    expect(schema.aggregateRating).toBeUndefined()
    expect(schema.inLanguage).toBe("zh-TW")
  })

  it("builds an Article schema with absolute page url", () => {
    const { container } = render(
      <ArticleJsonLd title="旅遊分帳怎麼算" description="說明" path="/guide/travel-split-bill" publishedAt="2026-12-01" />
    )
    const schema = readSchema(container)
    expect(schema["@type"]).toBe("Article")
    expect(schema.headline).toBe("旅遊分帳怎麼算")
    expect(schema.mainEntityOfPage).toMatch(/\/guide\/travel-split-bill$/)
    expect(schema.dateModified).toBe("2026-12-01")
  })

  it("keeps breadcrumb items ordered", () => {
    const { container } = render(
      <BreadcrumbJsonLd items={[{ name: "首頁", url: "/" }, { name: "教學", url: "/guide" }]} />
    )
    expect(readSchema(container).itemListElement.map((i: { position: number }) => i.position)).toEqual([1, 2])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/seo/json-ld.test.tsx`
Expected: FAIL — logo 為 `/icon-512x512.png`、WebApplication 仍有 `aggregateRating`、`ArticleJsonLd` 不存在。

- [ ] **Step 3: 改寫 `components/seo/json-ld.tsx`**

- 刪除 `import Script from "next/script"`，改用原生 `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />`（server 輸出較確定，測試也讀得到）。
- `const baseUrl = SITE_URL`（from `@/lib/seo/site`）。
- Organization `logo`: `${baseUrl}/icons/icon-512x512.png`。
- WebApplication 刪除 `aggregateRating`，加 `inLanguage: "zh-TW"` 與 `isAccessibleForFree: true`，`screenshot` 維持 `/og-image.png`。
- 新增 `ArticleJsonLd`：`@type: "Article"`、`headline`、`description`、`mainEntityOfPage: absoluteUrl(path)`、`datePublished`、`dateModified: updatedAt ?? publishedAt`、`inLanguage: "zh-TW"`、`author` 與 `publisher` 皆為 `{ "@type": "Organization", name: SITE_NAME, logo: ... }`。
- 移除各元件的 `id` prop（原生 script 不需要；測試用 querySelector 抓）。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/seo/json-ld.test.tsx`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add components/seo/json-ld.tsx tests/components/seo/json-ld.test.tsx
git commit -m "fix(seo): correct json-ld logo path, drop fake rating, add article schema"
```

---

### Task 4: 文章清單、sitemap、robots

**Files:**
- Create: `lib/seo/guides.ts`
- Modify: `app/sitemap.ts`
- Modify: `app/robots.ts`
- Test: `tests/lib/seo/guides.test.ts`
- Test: `tests/app/seo-routes.test.ts`

**Interfaces:**
- Produces: `interface Guide { slug: string; title: string; description: string; publishedAt: string; updatedAt: string }`、`GUIDES: readonly Guide[]`（3 筆）、`guidePath(slug: string): string`、`getGuide(slug: string): Guide`。
- Produces: sitemap 共 5 筆 URL：`/`、`/guide`、3 篇文章。

- [ ] **Step 1: Write the failing tests**

`tests/lib/seo/guides.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import { GUIDES, guidePath, getGuide } from "@/lib/seo/guides"

it("has three unique guide slugs", () => {
  expect(GUIDES).toHaveLength(3)
  expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(3)
})

it("builds guide paths", () => {
  expect(guidePath("travel-split-bill")).toBe("/guide/travel-split-bill")
})

it("looks up a guide by slug", () => {
  expect(getGuide("line-group-split").slug).toBe("line-group-split")
})
```

`tests/app/seo-routes.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import sitemap from "@/app/sitemap"
import robots from "@/app/robots"
import { SITE_URL } from "@/lib/seo/site"

describe("sitemap", () => {
  it("lists five real urls with no fragments", () => {
    const urls = sitemap().map((entry) => entry.url)
    expect(urls).toHaveLength(5)
    expect(urls.every((url) => url.startsWith(SITE_URL))).toBe(true)
    expect(urls.some((url) => url.includes("#"))).toBe(false)
    expect(new Set(urls).size).toBe(urls.length)
  })

  it("includes the guide hub and articles", () => {
    const urls = sitemap().map((entry) => entry.url)
    expect(urls).toContain(`${SITE_URL}/guide`)
    expect(urls).toContain(`${SITE_URL}/guide/travel-split-bill`)
  })
})

describe("robots", () => {
  it("blocks preview and auth routes while keeping the site crawlable", () => {
    const result = robots()
    const disallow = (result.rules as { disallow: string[] }).disallow
    expect(result.rules).toMatchObject({ allow: "/" })
    for (const path of ["/demo", "/brand-preview", "/debug", "/signin", "/signup", "/register"]) {
      expect(disallow).toContain(path)
    }
    expect(result.sitemap).toBe(`${SITE_URL}/sitemap.xml`)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/lib/seo/guides.test.ts tests/app/seo-routes.test.ts`
Expected: FAIL — guides 模組不存在、sitemap 有 hash URL、robots 缺路徑。

- [ ] **Step 3: Implement `lib/seo/guides.ts`**

三筆資料（`publishedAt` 與 `updatedAt` 都用 `"2026-12-01"`）：

```ts
{ slug: "travel-split-bill", title: "旅遊分帳怎麼算？3 種算法與實際範例", description: "用實際範例說明均分、按項目分、按比例分三種旅遊分帳算法，並整理換匯與小費的處理方式。" }
{ slug: "line-group-split", title: "LINE 群組分帳教學：不用下載 App", description: "直接在 LINE 群組裡記錄共同支出、自動結算，免安裝 App 的完整操作步驟。" }
{ slug: "multi-currency-trip", title: "出國多幣別分帳：日幣、韓元、歐元怎麼算", description: "整理三種匯率策略與換算範例，解決出國旅遊多幣別分帳最容易出錯的地方。" }
```

`guidePath(slug)` 回傳 `` `/guide/${slug}` ``；`getGuide(slug)` 找不到時 throw `new Error(\`Unknown guide: ${slug}\`)`。

- [ ] **Step 4: 改寫 `app/sitemap.ts` 與 `app/robots.ts`**

sitemap：

```ts
import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo/site"
import { GUIDES, guidePath } from "@/lib/seo/guides"

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/guide"), lastModified, changeFrequency: "weekly", priority: 0.8 },
    ...GUIDES.map((guide) => ({
      url: absoluteUrl(guidePath(guide.slug)),
      lastModified: new Date(guide.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ]
}
```

robots：`sitemap: absoluteUrl("/sitemap.xml")`，`disallow` 改為 `["/api/", "/admin", "/projects", "/settings", "/demo", "/brand-preview", "/debug", "/signin", "/signup", "/register"]`。

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/lib/seo tests/app/seo-routes.test.ts`
Expected: PASS。

- [ ] **Step 6: Commit**

```bash
git add lib/seo/guides.ts app/sitemap.ts app/robots.ts tests/lib/seo/guides.test.ts tests/app/seo-routes.test.ts
git commit -m "feat(seo): add guide registry and clean sitemap/robots"
```

---

### Task 5: `/guide` 設為公開路由並阻擋預覽頁索引

**Files:**
- Modify: `components/auth/liff-provider.tsx:31`
- Modify: `app/demo/layout.tsx`
- Create: `app/brand-preview/layout.tsx`
- Test: `tests/app/public-routes.test.ts`

**Interfaces:**
- Consumes: `NO_INDEX_METADATA` from Task 1。
- Produces: `PUBLIC_PREFIXES` 含 `"/guide"`；`/demo` 與 `/brand-preview` 輸出 `noindex`。

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi } from "vitest"

vi.mock("@line/liff", () => ({
  default: { init: vi.fn(), isLoggedIn: vi.fn(), getProfile: vi.fn() },
}))

import { PUBLIC_PREFIXES } from "@/components/auth/liff-provider"
import { NO_INDEX_METADATA } from "@/lib/seo/metadata"

it("treats the guide area as public so crawlers see content instead of a login screen", () => {
  expect(PUBLIC_PREFIXES).toContain("/guide")
})

it("marks design previews as noindex", () => {
  expect(NO_INDEX_METADATA.robots).toEqual({ index: false, follow: false })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/public-routes.test.ts`
Expected: FAIL — `PUBLIC_PREFIXES` 不含 `/guide`。

- [ ] **Step 3: 修改三個檔案**

- `components/auth/liff-provider.tsx`：`PUBLIC_PREFIXES` 改為 `["/admin", "/demo", "/guide"]`。
- `app/demo/layout.tsx`：加 `export const metadata = NO_INDEX_METADATA`（import from `@/lib/seo/metadata`）。
- 新增 `app/brand-preview/layout.tsx`：

```tsx
import type { ReactNode } from "react"
import { NO_INDEX_METADATA } from "@/lib/seo/metadata"

export const metadata = NO_INDEX_METADATA

export default function BrandPreviewLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/app/public-routes.test.ts`
Expected: PASS。

- [ ] **Step 5: 確認預渲染 HTML**

Run: `npm run build` 後執行 `grep -o '<meta name="robots" content="[^"]*"' .next/server/app/demo.html`
Expected: 含 `noindex`。

- [ ] **Step 6: Commit**

```bash
git add components/auth/liff-provider.tsx app/demo/layout.tsx app/brand-preview/layout.tsx tests/app/public-routes.test.ts
git commit -m "fix(seo): expose guide routes publicly and noindex design previews"
```

---

### Task 6: 產生 OG 分享圖

**Files:**
- Create: `scripts/generate-og-image.mjs`
- Create: `public/og-image.png`（腳本產出）
- Modify: `package.json`（加 `"seo:og"` script 與 `sharp` devDependency）
- Test: `tests/seo/og-image.test.ts`

**Interfaces:**
- Produces: `public/og-image.png`，1200×630 PNG。

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest"
import sharp from "sharp"
import { fileURLToPath } from "node:url"
import path from "node:path"

const ogPath = path.resolve(fileURLToPath(new URL("../../public/og-image.png", import.meta.url)))

it("ships a 1200x630 og image", async () => {
  const meta = await sharp(ogPath).metadata()
  expect(meta.width).toBe(1200)
  expect(meta.height).toBe(630)
  expect(meta.format).toBe("png")
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/seo/og-image.test.ts`
Expected: FAIL — 檔案不存在。

- [ ] **Step 3: 建立產圖腳本**

`scripts/generate-og-image.mjs`：用 sharp 將內嵌 SVG（1200×630，底色 `#5eb4b0`，白色標題「旅遊分帳神器」84px 粗體、副標「Wander Wallet · LINE 群組分帳」40px、底部四個功能點「多幣別 / AI 發票辨識 / 語音記帳 / 自動結算」24px，`font-family="PingFang TC, Noto Sans TC, sans-serif"`）輸出到 `public/og-image.png`；寫檔後用 `sharp(...).metadata()` 檢查寬高，不符則 `process.exit(1)` 並印出錯誤。

`package.json`：`devDependencies` 加 `"sharp": "^0.35.0"`（目前 `node_modules` 為 0.35.6），`scripts` 加 `"seo:og": "node scripts/generate-og-image.mjs"`。

- [ ] **Step 4: 產圖並確認**

Run: `npm run seo:og`
Expected: 印出 `public/og-image.png 1200x630`。

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/seo/og-image.test.ts`
Expected: PASS。

- [ ] **Step 6: Commit**

```bash
git add scripts/generate-og-image.mjs public/og-image.png package.json package-lock.json tests/seo/og-image.test.ts
git commit -m "feat(seo): generate 1200x630 open graph image"
```

---

### Task 7: `/guide` 版型元件與索引頁

**Files:**
- Create: `components/guide/guide-shell.tsx`
- Create: `components/guide/guide-card.tsx`
- Create: `app/guide/page.tsx`
- Test: `tests/app/guide-index.test.tsx`

**Interfaces:**
- Consumes: `GUIDES`, `guidePath` (Task 4)；`guideMetadata` (Task 1)。
- Produces: `interface Crumb { label: string; href?: string }`、`GuideShell({ breadcrumb: Crumb[]; children: ReactNode })`、`GuideCard({ guide: Guide })`。

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

import GuideIndexPage, { metadata } from "@/app/guide/page"

it("renders the guide hub with links to every article", () => {
  render(<GuideIndexPage />)
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("旅遊分帳教學")
  expect(screen.getByRole("link", { name: /旅遊分帳怎麼算/ })).toHaveAttribute("href", "/guide/travel-split-bill")
  expect(screen.getByRole("link", { name: /LINE 群組分帳/ })).toHaveAttribute("href", "/guide/line-group-split")
  expect(screen.getByRole("link", { name: /多幣別分帳/ })).toHaveAttribute("href", "/guide/multi-currency-trip")
})

it("keeps its own canonical", () => {
  expect(metadata.alternates?.canonical).toBe("/guide")
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/guide-index.test.tsx`
Expected: FAIL — `@/app/guide/page` 不存在。

- [ ] **Step 3: 建立 `GuideShell` 與 `GuideCard`**

`GuideShell`：server component，輸出
- `<header>`：`Wander Wallet` 文字 + `<Link href="/">回到首頁</Link>`。
- `<nav aria-label="麵包屑">`：`breadcrumb.map`，有 `href` 的用 `<Link>`，最後一項用 `<span aria-current="page">`。
- `<main className="mx-auto max-w-2xl px-6 py-10">{children}</main>`。
- `<footer>`：連到 `/guide` 與 `/`。

`GuideCard`：`<Link href={guidePath(guide.slug)}>` 包住 `title`（`<h3>`）與 `description`（`<p>`），沿用首頁 `bg-card border border-border/50 rounded-xl p-4` 樣式。

- [ ] **Step 4: 建立 `app/guide/page.tsx`**

```tsx
import type { Metadata } from "next"
import Link from "next/link"
import { guideMetadata } from "@/lib/seo/metadata"
import { GUIDES } from "@/lib/seo/guides"
import { GuideShell } from "@/components/guide/guide-shell"
import { GuideCard } from "@/components/guide/guide-card"

export const metadata: Metadata = guideMetadata({
  title: "旅遊分帳教學",
  description: "旅遊分帳怎麼算、LINE 群組分帳、出國多幣別換算，三個主題的完整教學。",
  path: "/guide",
  publishedAt: "2026-12-01",
})

export default function GuideIndexPage() {
  // GuideShell breadcrumb: [{ label: "首頁", href: "/" }, { label: "教學" }]
  // <h1>旅遊分帳教學</h1> + 一段引言 + GUIDES.map(GuideCard) + 回首頁 CTA
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/app/guide-index.test.tsx`
Expected: PASS (2 tests)。

- [ ] **Step 6: Commit**

```bash
git add components/guide/guide-shell.tsx components/guide/guide-card.tsx app/guide/page.tsx tests/app/guide-index.test.tsx
git commit -m "feat(guide): add guide shell, cards and index page"
```

---

### Task 8: 三篇教學文章

**Files:**
- Create: `app/guide/travel-split-bill/page.tsx`
- Create: `app/guide/line-group-split/page.tsx`
- Create: `app/guide/multi-currency-trip/page.tsx`
- Test: `tests/app/guide-articles.test.tsx`

**Interfaces:**
- Consumes: Task 1 `guideMetadata`、`NO_INDEX` 不需要；Task 3 `ArticleJsonLd`、`BreadcrumbJsonLd`；Task 4 `GUIDES`/`guidePath`；Task 7 `GuideShell`。
- Produces: 三個可索引頁面，canonical 各自獨立。

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

import TravelSplitPage, { metadata as travelMetadata } from "@/app/guide/travel-split-bill/page"
import LineGroupPage, { metadata as lineMetadata } from "@/app/guide/line-group-split/page"
import MultiCurrencyPage, { metadata as currencyMetadata } from "@/app/guide/multi-currency-trip/page"

const cases = [
  { page: <TravelSplitPage />, metadata: travelMetadata, canonical: "/guide/travel-split-bill", h1: /旅遊分帳怎麼算/ },
  { page: <LineGroupPage />, metadata: lineMetadata, canonical: "/guide/line-group-split", h1: /LINE 群組分帳/ },
  { page: <MultiCurrencyPage />, metadata: currencyMetadata, canonical: "/guide/multi-currency-trip", h1: /多幣別分帳/ },
]

describe.each(cases)("guide article $canonical", ({ page, metadata, canonical, h1 }) => {
  it("uses its own canonical and title", () => {
    expect(metadata.alternates?.canonical).toBe(canonical)
    expect(metadata.title).toBeTruthy()
  })

  it("renders a single h1 and article schema", () => {
    const { container } = render(page)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(h1)
    const types = Array.from(container.querySelectorAll('script[type="application/ld+json"]'))
      .map((node) => JSON.parse(node.innerHTML)["@type"])
    expect(types).toContain("Article")
    expect(types).toContain("BreadcrumbList")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/guide-articles.test.tsx`
Expected: FAIL — 三個頁面不存在。

- [ ] **Step 3: 撰寫三篇文章**

每個檔案的結構一率相同：`metadata = guideMetadata({ title, description, path, publishedAt: "2026-12-01" })`；`<GuideShell breadcrumb={[{label:"首頁",href:"/"},{label:"教學",href:"/guide"},{label: <文章短名>}]}>`；`<ArticleJsonLd .../>` 與 `<BreadcrumbJsonLd items={[{name:"首頁",url:absoluteUrl("/")},{name:"教學",url:absoluteUrl("/guide")},{name: <文章短名>,url:absoluteUrl(path)}]} />`；文末「延伸閱讀」列出另外兩篇（用 `GUIDES.filter` + `guidePath`）。

各篇必寫的 H2 結構與必須出現的具體內容：

1. `travel-split-bill`（H1「旅遊分帳怎麼算？3 種算法與實際範例」）
   - 為什麼旅遊分帳容易算錯：代墊、共同支出 vs 個人支出。
   - 算法一：全部均分（適用天數與消費接近）。
   - 算法二：按項目／按人頭分（誰點誰付）。
   - 算法三：按比例分（依天數或金額級距）。
   - 三種算法比較與選用時機（用清單或表格）。
   - 換匯要用單一匯率還是每日匯率。
   - 完整範例：4 人 5 天、總支出 48,000 元、其中一人只參加 3 天，算出每人應付金額。
   - 用 Wander Wallet 自動結算的 CTA（連到 `/`）。

2. `line-group-split`（H1「LINE 群組分帳教學：不用下載 App」）
   - 為什麼用 LINE 群組記帳。
   - 不用下載 App 的原理（LIFF：在 LINE 內開啟網頁）。
   - 步驟 1 建立旅程、步驟 2 邀請旅伴、步驟 3 記錄支出（三步都要有可執行描述）。
   - 通知與可見範圍（哪些人看得到哪些資料）。
   - 三個常見錯誤：忘記記錄代墊、重複記錄、只記總額沒記品項。
   - CTA（連到 `/`）。

3. `multi-currency-trip`（H1「出國多幣別分帳：日幣、韓元、歐元怎麼算」）
   - 多幣別為什麼最難算（每個人換匯時間點不同）。
   - 三種匯率策略：刷卡當下匯率、旅程固定匯率、每日匯率。
   - 換算範例：日幣 12,800、韓元 45,000、歐元 86.5，用示範匯率換成台幣，並說明小數位處理。
   - 手續費與退稅記在哪個項目。
   - 結算要用哪個幣別。
   - CTA（連到 `/`）。

每篇內文 800–1200 字，不得宣稱未經驗證的統計數字或使用者數量。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/app/guide-articles.test.tsx`
Expected: PASS (6 tests)。

- [ ] **Step 5: Commit**

```bash
git add app/guide/travel-split-bill app/guide/line-group-split app/guide/multi-currency-trip tests/app/guide-articles.test.tsx
git commit -m "feat(guide): add three travel expense splitting articles"
```

---

### Task 9: 首頁與 footer 的內部連結

**Files:**
- Modify: `app/page.tsx`（FAQ 區塊後新增「延伸閱讀」；footer 加 `/guide` 連結；nav 加「教學」）
- Test: `tests/app/home-guide-links.test.tsx`

**Interfaces:**
- Consumes: `GUIDES`、`guidePath`。

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))
vi.mock("@/components/system/theme-provider", () => ({
  useTheme: () => ({ theme: "light", setTheme: vi.fn() }),
}))

import HomePage from "@/app/page"

it("links to the guide hub and every article", () => {
  render(<HomePage />)
  expect(screen.getAllByRole("link", { name: /旅遊分帳怎麼算/ })[0]).toHaveAttribute("href", "/guide/travel-split-bill")
  expect(screen.getAllByRole("link", { name: /LINE 群組分帳/ })[0]).toHaveAttribute("href", "/guide/line-group-split")
  expect(screen.getAllByRole("link", { name: /多幣別分帳/ })[0]).toHaveAttribute("href", "/guide/multi-currency-trip")
  expect(screen.getAllByRole("link", { name: /教學/ }).some((a) => a.getAttribute("href") === "/guide")).toBe(true)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/home-guide-links.test.tsx`
Expected: FAIL — 找不到連到 `/guide` 的連結。

- [ ] **Step 3: 新增區塊與連結**

- 在 FAQ `<section>` 之後、CTA 之前插入 `<section id="guides" aria-labelledby="guides-title">`：`<h2 id="guides-title">旅遊分帳教學</h2>` + `GUIDES.map` 產生 `<Link href={guidePath(g.slug)}>` 卡片（標題 `<h3>`、描述 `<p>`）+ 一個 `href="/guide"` 的「查看全部教學」。
- nav 的「FAQ」按鈕旁加 `<Link href="/guide">教學</Link>`（沿用 `Button variant="ghost" size="sm"` 樣式）。
- footer 加 `<Link href="/guide">旅遊分帳教學</Link>`。

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/app/home-guide-links.test.tsx`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add app/page.tsx tests/app/home-guide-links.test.tsx
git commit -m "feat(seo): link guide articles from the landing page"
```

---

### Task 10: 全站驗證

**Files:**
- Modify: 無（只驗證）

- [ ] **Step 1: Lint 與測試**

Run: `npm run lint`
Expected: 0 errors。
Run: `npm run test:run`
Expected: 全綠。

- [ ] **Step 2: Build**

Run: `npm run build`
Expected: 成功，且輸出含 `/guide`、三篇文章的靜態頁。

- [ ] **Step 3: 檢查產出的 SEO 檔案**

Run: `grep -c "<loc>" .next/server/app/sitemap.xml.body`
Expected: `5`
Run: `grep -c "#" .next/server/app/sitemap.xml.body`
Expected: `0`
Run: `grep -o 'name="robots" content="[^"]*"' .next/server/app/guide/travel-split-bill.html`
Expected: 不含 `noindex`（文章頁要可索引）。

- [ ] **Step 4: 確認爬蟲看到的是內容而不是登入畫面**

Run: `grep -c "旅遊分帳怎麼算" .next/server/app/guide/travel-split-bill.html`
Expected: 大於 0（若為 0，表示 `PUBLIC_PREFIXES` 未生效，回 Task 5）。

- [ ] **Step 5: Commit（若有格式化差異）**

```bash
git status --short
# 只有本次相關檔案才 add；否則跳過
```

---

## 上線後（需人工操作，不在程式範圍）

1. Vercel 設定 `NEXT_PUBLIC_SITE_URL`（可留空用預設）。
2. Vercel 設定 `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`，或在 GSC 用 DNS 驗證。
3. 部署後到 Google Search Console 提交 `https://<網域>/sitemap.xml`。
4. 用 Rich Results Test 檢查 `/`、`/guide`、`/guide/travel-split-bill`。
5. 2–4 週後看 GSC「查詢」報表，依實際曝光字詞調整文章主題。
