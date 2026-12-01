import type { Metadata } from "next"
import { guideMetadata } from "@/lib/seo/metadata"
import { getGuide } from "@/lib/seo/guides"
import { GuideArticle } from "@/components/guide/guide-article"

const guide = getGuide("multi-currency-trip")

export const metadata: Metadata = guideMetadata({
  title: guide.title,
  description: guide.description,
  path: "/guide/multi-currency-trip",
  publishedAt: guide.publishedAt,
  updatedAt: guide.updatedAt,
})

export default function MultiCurrencyTripPage() {
  return (
    <GuideArticle slug={guide.slug}>
      <article className="space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-bold text-foreground">出國多幣別分帳：日幣、韓元、歐元怎麼算</h1>
          <p className="leading-relaxed text-muted-foreground">
            一趟旅行換了三種幣別，回國後要對帳，才發現每個人記的匯率都不一樣。這篇整理三種匯率策略、實際換算範例，以及手續費與退稅該記在哪裡。
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">多幣別為什麼最難算</h2>
          <p className="leading-relaxed text-muted-foreground">
            單一幣別時，分帳只是加減法；多幣別時，每個人換匯的時間點、換到的匯率、付的手續費都不同。
            有人出發前在銀行換好現鈔，有人刷卡等帳單，有人用電子支付即時扣款，最後三個人對同一筆日幣消費可能得出三種台幣金額。
          </p>
          <p className="leading-relaxed text-muted-foreground">
            解法不是找到「最正確」的匯率，而是<strong>事先選定一種規則，整趟都照同一個規則算</strong>。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">三種匯率策略</h2>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>
              <strong>旅程固定匯率：</strong>出發前查好一個匯率並公告，整趟都用它。最好溝通，換算結果也可預期，缺點是與實際刷卡金額會有小差距。
            </li>
            <li>
              <strong>刷卡當下匯率：</strong>每筆支出依帳單上的實際台幣金額記錄。最精確，但需要等帳單出帳，旅程中無法即時看到台幣總額。
            </li>
            <li>
              <strong>每日匯率：</strong>每天更新一次匯率。介於兩者之間，但要記得標記每筆使用的日期，否則事後對不起來。
            </li>
          </ul>
          <p className="leading-relaxed text-muted-foreground">
            小團體旅遊最常用的是「旅程固定匯率」：出發時講好一次，大家心裡有底，結算也快。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">換算範例</h2>
          <p className="leading-relaxed text-muted-foreground">
            以下用示範匯率計算，實際匯率請以你換匯或刷卡當下的數字為準：
          </p>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>日幣：1 JPY = 0.215 TWD。12,800 日幣 × 0.215 = 2,752 元。</li>
            <li>韓元：1 KRW = 0.023 TWD。45,000 韓元 × 0.023 = 1,035 元。</li>
            <li>歐元：1 EUR = 34.5 TWD。86.5 歐元 × 34.5 = 2,984.25 元，四捨五入為 2,984 元。</li>
          </ul>
          <p className="leading-relaxed text-muted-foreground">
            小數位一律換算後四捨五入到整數，累積的差額在最後結算時由一人吸收。
            如果每筆都保留兩位小數，結算頁會出現很多零頭，反而更難轉帳。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">手續費與退稅怎麼記</h2>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>
              <strong>海外刷卡手續費：</strong>直接加進該筆支出。例如帳單是 1,035 元加 15 元手續費，就記 1,050 元，不要另外開一筆。
            </li>
            <li>
              <strong>換鈔手續費：</strong>記在換錢的那個人身上，或平均分攤，出發前講好即可。
            </li>
            <li>
              <strong>退稅：</strong>退到誰的卡就記成那個人的代墊，用來沖回共同支出；如果是退現金，則視為一筆負數的共同支出。
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">結算要用哪個幣別</h2>
          <p className="leading-relaxed text-muted-foreground">
            建議統一用台幣結算。理由很簡單：大家最後轉帳用的是台幣，如果每個人用不同幣別結算，還得再換一次匯，等於多一次爭議。
            真的有人在國外就先把錢還清，也可以在旅程中即時結算一次，剩下的回國再用台幣結清。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">實務建議</h2>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>出發前在群組公告匯率規則，並截圖留存。</li>
            <li>每筆支出都選原本的幣別，不要自己先換成台幣再記。</li>
            <li>大筆支出（住宿、機票）另外加備註，方便事後核對。</li>
            <li>回國後先用工具跑一次結算，再開始轉帳，避免來回補差額。</li>
          </ul>
        </section>
      </article>
    </GuideArticle>
  )
}
