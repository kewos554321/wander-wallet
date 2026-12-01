import type { ReactNode } from "react"
import Link from "next/link"
import { GuideShell } from "./guide-shell"
import { GuideCard } from "./guide-card"
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/seo/json-ld"
import { GUIDES, getGuide, guidePath } from "@/lib/seo/guides"
import { absoluteUrl } from "@/lib/seo/site"

/**
 * Shared article frame: breadcrumb + structured data + related links + CTA.
 * Pages only supply their own h1 and prose.
 */
export function GuideArticle({ slug, children }: { slug: string; children: ReactNode }) {
  const guide = getGuide(slug)
  const path = guidePath(slug)
  const related = GUIDES.filter((item) => item.slug !== slug)

  return (
    <GuideShell
      breadcrumb={[
        { label: "首頁", href: "/" },
        { label: "教學", href: "/guide" },
        { label: guide.title },
      ]}
    >
      <ArticleJsonLd
        title={guide.title}
        description={guide.description}
        path={path}
        publishedAt={guide.publishedAt}
        updatedAt={guide.updatedAt}
      />
      <BreadcrumbJsonLd
        items={[
          { name: "首頁", url: absoluteUrl("/") },
          { name: "教學", url: absoluteUrl("/guide") },
          { name: guide.title, url: absoluteUrl(path) },
        ]}
      />

      {children}

      <section className="mt-12 border-t pt-8" aria-labelledby="related-title">
        <h2 id="related-title" className="text-xl font-bold text-foreground">
          延伸閱讀
        </h2>
        <div className="mt-4 grid gap-4">
          {related.map((item) => (
            <GuideCard key={item.slug} guide={item} />
          ))}
        </div>
      </section>

      <div className="mt-10 rounded-xl border border-border/50 bg-muted/40 p-5">
        <h2 className="font-semibold text-foreground">用 Wander Wallet 自動算</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          在 LINE 群組裡記錄共同支出，系統自動換算幣別、算出誰該付誰多少錢，免費使用、不用下載 App。
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          免費開始分帳
        </Link>
      </div>
    </GuideShell>
  )
}
