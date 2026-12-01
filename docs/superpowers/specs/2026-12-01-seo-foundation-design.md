# SEO 基礎建設與內容頁 — Design Spec

Date: 2026-12-01
Status: proposed
Scope: metadata / structured data / sitemap / robots / OG image / 新增 `/guide` 內容頁

## Goal

讓 Google 能正確收錄 Wander Wallet，並具備被長尾關鍵字搜尋到的內容基礎。

1. 移除所有會阻礙收錄或觸犯 Google 政策的設定（假驗證碼、假評價、失效分享圖、無效 sitemap URL）。
2. 將站台網址集中成單一常數，換網域只需改環境變數。
3. 阻擋設計預覽與認證頁面被索引，避免薄內容稀釋品質。
4. 新增 `/guide` 內容區（索引頁 + 3 篇教學文章），並以內部連結與首頁串接。
5. 讓每篇內容頁有獨立 metadata、breadcrumb 與 Article 結構化資料。

## Non-goals

- 不換網域、不買網域、不改 Vercel 專案設定。
- 不做多語系（i18n）或 hreflang。
- 不引入 CMS、MDX、資料庫驅動的文章系統。
- 不調整首頁的視覺設計、文案主體或 LIFF 流程。
- 不做關鍵字廣告、外部連結建設或內容行銷排程。
- 不追求首頁 Lighthouse 滿分；本階段不改首頁 `"use client"` 架構。
- 不動 `/projects`、`/admin`、`/api` 等需登入或後台路由的行為。

## Current state

- `app/layout.tsx` 已有完整 metadata（title template、description、keywords、OG、Twitter、robots）。
- `verification.google` 是佔位字串 `"YOUR_GOOGLE_VERIFICATION_CODE"`，等於未驗證 Search Console。
- OG/Twitter 圖片指向 `/og-image.png`，`public/` 不存在該檔。
- `components/seo/json-ld.tsx` 的 Organization `logo` 指向 `/icon-512x512.png`（實際在 `/icons/`）。
- 同檔的 `WebApplication.aggregateRating` 是虛構的 4.8 分 / 100 則，違反 Google 評論標記政策。
- `app/sitemap.ts` 列出 `/#features`、`/#faq` 兩個 hash URL，Google 會忽略，實際只有 1 個可收錄 URL。
- `app/robots.ts` 只擋 `/api/`、`/admin/`、`/projects/`、`/settings/`；`/demo`、`/brand-preview`、`/debug` 會被收錄。
- `/` 是 `"use client"` 元件，但 Next.js 仍會預渲染，內容有進 HTML（已確認 `.next/server/app/index.html` 含頁面文字）。
- 專案沒有內容頁，沒有任何指向首頁的內部連結來源。
- `components/seo/json-ld.tsx` 的 `BreadcrumbJsonLd` 已實作但未被使用。
- `sharp` 已在 `node_modules`，可用來產生靜態 PNG。

## Approaches considered

1. **就地修正 + 新增 `/guide` 靜態頁（採用）** — 修改既有 SEO 檔案，抽 `lib/seo/site.ts` 常數，新增 4 個 server component 頁面。風險低、依賴不增加。
2. 全面重整 — 拆解首頁 client 邊界、導入 MDX、重建所有 metadata。SEO 上限較高但改動大，容易碰壞 LIFF 流程。
3. 只補內容不修技術 — 搜尋引擎仍無法驗證、分享預覽空白、假評價有降權風險。

採用 1，並只從 2 借用「網址集中成常數」這一點。

## Architecture

```text
lib/seo/site.ts ─────────────────────────────┐
  SITE_URL / SITE_NAME / DEFAULT_DESCRIPTION  │
  ├── app/layout.tsx        (metadata)        │
  ├── app/robots.ts                          │
  ├── app/sitemap.ts                         │
  └── components/seo/json-ld.tsx             │
                                             ▼
                                  產生 /robots.txt, /sitemap.xml

app/guide/page.tsx ──────────┐
app/guide/travel-split-bill  ├── GuideLayout / GuideArticle（新元件）
app/guide/line-group-split   ├── BreadcrumbJsonLd + ArticleJsonLd
app/guide/multi-currency-trip┘
        ▲
        └── app/page.tsx「延伸閱讀」區塊 + footer 連結
```

### 1. `lib/seo/site.ts`（新檔）

- `SITE_URL`：`process.env.NEXT_PUBLIC_SITE_URL ?? "https://wander-wallet-app.vercel.app"`，去掉結尾斜線。
- `SITE_NAME = "Wander Wallet"`、`SITE_TAGLINE`、`DEFAULT_DESCRIPTION`、`DEFAULT_KEYWORDS`（沿用現有 `app/layout.tsx` 的清單）。
- 匯出 `absoluteUrl(path)` helper，避免各處手動串字串。

### 2. `app/layout.tsx`

- `metadataBase: new URL(SITE_URL)`。
- `verification.google` 改為 `process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`；未設定時整個 `verification` 欄位不輸出（不可送出假碼）。
- `alternates.canonical` 改 `"/"`，語言版本用 `absoluteUrl("/")`。
- `openGraph.url`、`twitter.creator` 調整：移除不存在的 `@wanderwallet`，`images` 維持 `/og-image.png`（檔案會被產出）。
- `appLinks.web.url` 改用 `SITE_URL`。
- title / description / keywords 改用常數，內容不變。

### 3. `components/seo/json-ld.tsx`

- `baseUrl` 改 import `SITE_URL`。
- Organization `logo` → `${SITE_URL}/icons/icon-512x512.png`。
- 移除 `aggregateRating`。
- WebApplication 補 `inLanguage: "zh-TW"`、`isAccessibleForFree: true`。
- 新增 `ArticleJsonLd({ title, description, path, datePublished, dateModified })`：`@type: Article`，`author`/`publisher` 指向 Organization。
- 所有 JSON-LD 改用原生 `<script type="application/ld+json">`（server 輸出較確定，也方便測試），不再使用 `next/script`。

### 4. `app/sitemap.ts` / `app/robots.ts`

- sitemap 只列真實 URL：`/`、`/guide`、3 篇文章（共 5 筆），移除 hash 條目。
- robots：`allow: "/"`，`disallow` 擴充為 `/api/`、`/admin`、`/projects`、`/settings`、`/demo`、`/brand-preview`、`/debug`、`/signin`、`/signup`、`/register`。
- sitemap URL 用 `absoluteUrl("/sitemap.xml")`。

### 5. `noindex` 雙保險

- 新增 `app/demo/layout.tsx` 的 `metadata = { robots: { index: false, follow: false } }`（現有 layout 是 server component，可直接加 export）。
- `app/brand-preview/page.tsx` 是 `"use client"`，無法 export metadata：新增 `app/brand-preview/layout.tsx`（server）承載 `noindex` metadata。

### 6. `public/og-image.png`

- 以 `sharp` 將手寫 SVG（1200×630、品牌色 `#5eb4b0`、標題「Wander Wallet 旅遊分帳神器」、副標與 4 個功能點）轉為 PNG，commit 進 `public/`。
- 驗證尺寸為 1200×630，檔案 < 300KB。

### 7. `/guide` 內容頁

新增 server components，共用 `components/guide/` 下的版型元件（頁首導覽、breadcrumb、文章容器、文末 CTA、延伸閱讀）。

| 路徑 | Title（≤60 字元概念） | 目標意圖 |
|---|---|---|
| `/guide` | 旅遊分帳教學總覽 | 導覽、內部連結樞紐 |
| `/guide/travel-split-bill` | 旅遊分帳怎麼算？3 種算法與範例 | 分帳算法、AA 制 |
| `/guide/line-group-split` | LINE 群組分帳教學：不用下載 App | LINE 分帳 |
| `/guide/multi-currency-trip` | 出國多幣別分帳：日幣/韓元/歐元怎麼算 | 多幣別、出國分帳 |

每篇規格：
- 800–1200 字繁中內容，H1 只有一個，H2/H3 分節。
- `export const metadata`：title、description、`alternates.canonical`、openGraph（type: article）。
- 可見 breadcrumb（首頁 › 教學 › 文章）＋ `BreadcrumbJsonLd` ＋ `ArticleJsonLd`。
- 文末連結：其他兩篇教學 + 首頁使用說明。
- 內容為一般性理財/旅遊知識，不宣稱未驗證的數據。
- `/guide` 必須加入 `components/auth/liff-provider.tsx` 的 `PUBLIC_PREFIXES`，否則 `AuthGate` 會讓爬蟲只看到載入／登入畫面。

### 8. 首頁內部連結

- 在 FAQ 區塊後新增「延伸閱讀」卡片區（3 篇教學 + 總覽），沿用現有 `FeatureCard` 視覺語言。
- footer 加 `/guide` 連結。
- 僅新增 JSX，不改既有區塊順序與文案。

## Testing / Verification

1. `npm run lint`、`npm run test:run` 全綠。
2. `npm run build` 成功。
3. 檢查產出：
   - `.next/server/app/index.html` 含「延伸閱讀」與 `/guide/` 連結。
   - sitemap 產出 5 筆、無 `#`。
   - robots.txt 含新增 disallow。
   - `/guide/*` 的 HTML 含 `<title>`、canonical、Article JSON-LD。
4. `public/og-image.png` 尺寸 1200×630。
5. 以 `curl` 起 `next start` 驗證 `/robots.txt`、`/sitemap.xml`、`/guide` HTTP 200。

## Rollout checklist（需使用者操作）

1. Vercel 設定 `NEXT_PUBLIC_SITE_URL`（目前可留預設）。
2. Vercel 設定 `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`，或在 GSC 用 DNS / HTML 檔驗證。
3. 部署後於 Google Search Console 提交 `/sitemap.xml`。
4. 用 Rich Results Test 檢查 `/`、`/guide/*` 的 FAQ / Article / Breadcrumb。
5. 觀察 2–4 週收錄狀況，再依 GSC 查詢字詞調整文章主題。

## Risks

- 內容頁是新頁面，短期不會立即排名；此設計的目標是「可被收錄且具備排名基礎」。
- 移除假 `aggregateRating` 會讓搜尋結果少星星，但避免政策風險，長期較安全。
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` 未設定時不會有 verification meta，GSC 需改用其他驗證方式。
