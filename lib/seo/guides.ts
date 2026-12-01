export interface Guide {
  slug: string
  title: string
  description: string
  publishedAt: string
  updatedAt: string
}

const PUBLISHED_AT = "2026-12-01"

/**
 * The single source of truth for guide pages. Consumed by the guide index,
 * each article's related links, and the sitemap.
 */
export const GUIDES: readonly Guide[] = [
  {
    slug: "travel-split-bill",
    title: "旅遊分帳怎麼算？3 種算法與實際範例",
    description: "用實際範例說明均分、按項目分、按比例分三種旅遊分帳算法，並整理換匯與小費的處理方式。",
    publishedAt: PUBLISHED_AT,
    updatedAt: PUBLISHED_AT,
  },
  {
    slug: "line-group-split",
    title: "LINE 群組分帳教學：不用下載 App",
    description: "直接在 LINE 群組裡記錄共同支出、自動結算，免安裝 App 的完整操作步驟。",
    publishedAt: PUBLISHED_AT,
    updatedAt: PUBLISHED_AT,
  },
  {
    slug: "multi-currency-trip",
    title: "出國多幣別分帳：日幣、韓元、歐元怎麼算",
    description: "整理三種匯率策略與換算範例，解決出國旅遊多幣別分帳最容易出錯的地方。",
    publishedAt: PUBLISHED_AT,
    updatedAt: PUBLISHED_AT,
  },
]

export function guidePath(slug: string): string {
  return `/guide/${slug}`
}

export function getGuide(slug: string): Guide {
  const guide = GUIDES.find((item) => item.slug === slug)
  if (!guide) throw new Error(`Unknown guide: ${slug}`)
  return guide
}
