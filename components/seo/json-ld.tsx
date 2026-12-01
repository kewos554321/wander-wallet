import { SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/seo/site"

const LOGO_URL = `${SITE_URL}/icons/icon-512x512.png`

function JsonLd({ schema }: { schema: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  )
}

// Organization/Brand Schema
export function OrganizationJsonLd() {
  return (
    <JsonLd
      schema={{
        "@context": "https://schema.org",
        "@type": "Organization",
        name: SITE_NAME,
        url: SITE_URL,
        logo: LOGO_URL,
        description: "旅行分帳神器 - 在 LINE 群組中輕鬆管理共同支出",
        sameAs: [],
        contactPoint: {
          "@type": "ContactPoint",
          email: "kewos554321@gmail.com",
          contactType: "customer service",
          availableLanguage: ["zh-TW", "en"],
        },
      }}
    />
  )
}

// WebApplication Schema
export function WebApplicationJsonLd() {
  return (
    <JsonLd
      schema={{
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: SITE_NAME,
        url: SITE_URL,
        description:
          "輕鬆記錄旅遊支出，自動計算分帳，讓出遊不再為錢煩惱。支援多人分帳、即時同步、LINE 登入。",
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript. Requires HTML5.",
        inLanguage: "zh-TW",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "TWD",
        },
        featureList: [
          "群組分帳",
          "多幣別支援",
          "LINE 通知",
          "AI 發票辨識",
          "語音快速記帳",
          "消費統計",
          "一鍵分享",
          "匯出報表",
        ],
        screenshot: `${SITE_URL}/og-image.png`,
        softwareVersion: "1.0.0",
        author: {
          "@type": "Organization",
          name: `${SITE_NAME} Team`,
        },
      }}
    />
  )
}

// FAQ Schema
interface FaqItem {
  question: string
  answer: string
}

interface FaqSection {
  category: string
  items: FaqItem[]
}

export function FaqJsonLd({ faqs }: { faqs: FaqSection[] }) {
  const allFaqs = faqs.flatMap((section) => section.items)

  return (
    <JsonLd
      schema={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: "zh-TW",
        mainEntity: allFaqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      }}
    />
  )
}

// BreadcrumbList Schema
interface BreadcrumbItem {
  name: string
  url: string
}

export function BreadcrumbJsonLd({ items }: { items: BreadcrumbItem[] }) {
  return (
    <JsonLd
      schema={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      }}
    />
  )
}

// HowTo Schema for tutorial section
export function HowToJsonLd() {
  return (
    <JsonLd
      schema={{
        "@context": "https://schema.org",
        "@type": "HowTo",
        name: "如何使用 Wander Wallet 分帳",
        description: "只需 3 步驟，輕鬆開始使用 Wander Wallet 進行旅行分帳",
        step: [
          {
            "@type": "HowToStep",
            position: 1,
            name: "建立旅行旅程",
            text: "輸入旅行名稱、選擇幣別，即可開始",
          },
          {
            "@type": "HowToStep",
            position: 2,
            name: "邀請旅伴加入",
            text: "分享旅程連結到 LINE 群組，點擊即可加入",
          },
          {
            "@type": "HowToStep",
            position: 3,
            name: "記錄每筆支出",
            text: "輸入金額、選擇分攤旅伴，系統自動計算",
          },
        ],
        totalTime: "PT5M",
      }}
    />
  )
}

// Article Schema for guide pages
export function ArticleJsonLd({
  title,
  description,
  path,
  publishedAt,
  updatedAt,
}: {
  title: string
  description: string
  path: string
  publishedAt: string
  updatedAt?: string
}) {
  return (
    <JsonLd
      schema={{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: title,
        description,
        mainEntityOfPage: absoluteUrl(path),
        datePublished: publishedAt,
        dateModified: updatedAt ?? publishedAt,
        inLanguage: "zh-TW",
        author: {
          "@type": "Organization",
          name: SITE_NAME,
          logo: LOGO_URL,
        },
        publisher: {
          "@type": "Organization",
          name: SITE_NAME,
          logo: LOGO_URL,
        },
      }}
    />
  )
}
