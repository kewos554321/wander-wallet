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
  return (
    <GuideShell breadcrumb={[{ label: "首頁", href: "/" }, { label: "教學" }]}>
      <h1 className="text-3xl font-bold text-foreground">旅遊分帳教學</h1>
      <p className="mt-3 leading-relaxed text-muted-foreground">
        一群人出去玩，最麻煩的往往不是行程，而是最後誰該付誰多少錢。這裡整理了三個最常遇到的問題：
        分帳算法怎麼選、怎麼在 LINE 群組裡記帳，以及出國遇到多種幣別時怎麼換算。
      </p>

      <div className="mt-8 grid gap-4">
        {GUIDES.map((guide) => (
          <GuideCard key={guide.slug} guide={guide} />
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-border/50 bg-muted/40 p-5">
        <h2 className="font-semibold text-foreground">不想手算？直接讓工具幫你</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Wander Wallet 在 LINE 裡就能記錄共同支出、自動換算幣別並算出最少轉帳次數，免費使用、不用下載 App。
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          開始分帳
        </Link>
      </div>
    </GuideShell>
  )
}
