import type { Metadata } from "next"
import { guideMetadata } from "@/lib/seo/metadata"
import { getGuide } from "@/lib/seo/guides"
import { GuideArticle } from "@/components/guide/guide-article"

const guide = getGuide("travel-split-bill")

export const metadata: Metadata = guideMetadata({
  title: guide.title,
  description: guide.description,
  path: "/guide/travel-split-bill",
  publishedAt: guide.publishedAt,
  updatedAt: guide.updatedAt,
})

export default function TravelSplitBillPage() {
  return (
    <GuideArticle slug={guide.slug}>
      <article className="space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-bold text-foreground">旅遊分帳怎麼算？3 種算法與實際範例</h1>
          <p className="leading-relaxed text-muted-foreground">
            一群人出去玩，最怕的不是花錢，而是回來之後算不清楚誰欠誰。這篇用一個具體例子，把三種常見的分帳算法講清楚，也整理換匯、手續費與小費該怎麼處理。
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">為什麼旅遊分帳容易算錯</h2>
          <p className="leading-relaxed text-muted-foreground">
            旅遊分帳的核心只有兩件事：<strong>誰先付了錢</strong>（代墊），以及
            <strong>每個人應該分攤多少</strong>。多數爭議不是數學問題，而是這兩個數字沒有在一開始講清楚。
          </p>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>少數人先刷卡或先墊現金，其他人容易忘記自己還沒付。</li>
            <li>共同支出（住宿、租車）和個人支出（伴手禮、私人行程）混在一起。</li>
            <li>每個人換匯的時間點不同，用哪一天的匯率都能吵。</li>
            <li>零碎支出（飲料、車資）金額小，乾脆不記，最後就差幾百元。</li>
          </ul>
          <p className="leading-relaxed text-muted-foreground">
            建議出發前先講好規則：哪些算共同支出、用哪種算法、匯率怎麼定。規則一旦固定，後面的記帳就只是把數字填進去。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">算法一：全部均分</h2>
          <p className="leading-relaxed text-muted-foreground">
            最簡單也最不容易吵架的做法。把整趟旅程的共同支出加總，除以參加人數。
          </p>
          <p className="leading-relaxed text-muted-foreground">
            <strong>公式：</strong>每人分攤 = 總共同支出 ÷ 人數
          </p>
          <p className="leading-relaxed text-muted-foreground">
            <strong>範例：</strong>4 人同行 5 天，共同支出共 48,000 元，每人分攤 48,000 ÷ 4 = 12,000 元。
            如果有人先付了 20,000 元，他就應該收回 20,000 − 12,000 = 8,000 元。
          </p>
          <p className="leading-relaxed text-muted-foreground">
            適合天數相同、消費型態接近的小團體（大約 3 到 4 人）。缺點是有人只吃一餐、有人多住一晚時，均分會讓其中一方覺得吃虧。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">算法二：按項目分（誰點誰付）</h2>
          <p className="leading-relaxed text-muted-foreground">
            先把支出分成「共同」與「個人」兩類，只有共同支出進公帳。共同支出也可以只分給實際參與的人：不喝酒的人不用分酒錢，不吃牛的人不用分牛排。
          </p>
          <p className="leading-relaxed text-muted-foreground">
            做法很簡單：每記一筆支出，就勾選這筆錢由哪些人分攤。系統只會把有勾選的人算進分母。
            這種算法對「有人中途加入或提早離開」的行程特別好用，因為每筆支出都可以有自己的名單。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">算法三：按比例分</h2>
          <p className="leading-relaxed text-muted-foreground">
            當大家的參與程度差很多時，用「人天」或「住宿晚數」當權重最公平。以下用同一個 48,000 元的例子，但其中 A 只參加 3 天：
          </p>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>總人天 = A 的 3 天 + 其他三人各 5 天 = 3 + 5 + 5 + 5 = 18 人天。</li>
            <li>每人天單價 = 48,000 ÷ 18 ≈ 2,666.67 元。</li>
            <li>A 應分攤 3 × 2,666.67 ≈ 8,000 元。</li>
            <li>其他三人各分攤 5 × 2,666.67 ≈ 13,333 元。</li>
          </ul>
          <p className="leading-relaxed text-muted-foreground">
            四捨五入後總和可能差 1 元，慣例是由主揪或指定一人吸收，不需要為了一塊錢再開一次群組。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">三種算法怎麼選</h2>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>天數、消費都接近：用均分，最快也最少爭議。</li>
            <li>有人中途加入、有人不吃特定食物：用按項目分。</li>
            <li>住宿天數差很多、只跟部分行程：用按比例分。</li>
            <li>最實務的做法是混合：共同支出按比例，個人支出自己付。</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">換匯要用哪一天的匯率？</h2>
          <p className="leading-relaxed text-muted-foreground">
            常見做法有三種：整趟旅程用出發前公告的固定匯率、每筆用刷卡當下的帳單匯率、或每天更新匯率。
            固定匯率最好溝通，因為大家事先就知道換算基準；刷卡當下匯率最精確，但要一筆一筆對帳單。
            不論選哪一種，<strong>只要整趟一致就好</strong>，最怕的是每個人各用各的匯率。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">小費、手續費、退稅怎麼記</h2>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>小費：跟著原本的支出一起分攤，不要另外記一筆。</li>
            <li>刷卡手續費：算進該筆消費的金額，避免出現一堆 15 元、30 元的零頭。</li>
            <li>退稅：退到誰的卡，就記成那個人的代墊，用來沖回共同支出。</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">不想手算，就讓工具算</h2>
          <p className="leading-relaxed text-muted-foreground">
            只要每個人都把代墊記進同一個地方，結算就只是「代墊總額 − 應分攤額」。
            Wander Wallet 會在每次新增支出時自動更新每個人的應收應付，結算頁還會把轉帳次數降到最少，
            不需要另外開試算表。
          </p>
        </section>
      </article>
    </GuideArticle>
  )
}
