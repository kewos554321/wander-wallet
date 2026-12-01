import type { Metadata } from "next"
import { guideMetadata } from "@/lib/seo/metadata"
import { getGuide } from "@/lib/seo/guides"
import { GuideArticle } from "@/components/guide/guide-article"

const guide = getGuide("line-group-split")

export const metadata: Metadata = guideMetadata({
  title: guide.title,
  description: guide.description,
  path: "/guide/line-group-split",
  publishedAt: guide.publishedAt,
  updatedAt: guide.updatedAt,
})

export default function LineGroupSplitPage() {
  return (
    <GuideArticle slug={guide.slug}>
      <article className="space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-bold text-foreground">LINE 群組分帳教學：不用下載 App</h1>
          <p className="leading-relaxed text-muted-foreground">
            出遊的討論本來就在 LINE 群組裡，分帳卻常常被拉到另一個 App 或另一份試算表。這篇說明怎麼直接在 LINE 群組裡完成記帳與結算，以及最常踩到的三個坑。
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">為什麼要在 LINE 群組裡分帳</h2>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>大家本來就都在同一個群組，不需要再揪一次加入新服務。</li>
            <li>支出發生時當場記，比回國後翻帳單回想準確得多。</li>
            <li>誰付了多少、誰還沒付，群組成員都看得到，減少事後爭議。</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">不用下載 App 的原理：LIFF</h2>
          <p className="leading-relaxed text-muted-foreground">
            LIFF 全名是 LINE Front-end Framework，簡單說就是「在 LINE 裡面開啟的網頁」。
            點開連結後，頁面會在 LINE 的內建瀏覽器中開啟，直接用你的 LINE 帳號登入，不需要另外註冊帳號或記一組新密碼。
          </p>
          <p className="leading-relaxed text-muted-foreground">
            因為是網頁，所以手機、平板、電腦都能開；資料存在雲端，換手機也不會不見。也因為不用安裝，旅伴只要點一次連結就能加入，不必先說服大家下載 App。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">步驟一：建立旅程</h2>
          <p className="leading-relaxed text-muted-foreground">
            從首頁點「建立旅程」，輸入旅行名稱（例如「東京五日」）並選擇主要幣別。主要幣別是結算時使用的幣別，通常選台幣；
            如果整趟都在日本、想直接用日幣結算，也可以選日幣。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">步驟二：邀請旅伴</h2>
          <p className="leading-relaxed text-muted-foreground">
            在旅程設定裡點「分享」，把專屬連結貼到 LINE 群組。旅伴點開後就能加入這個旅程。
            如果有人還沒加入，可以先把他新增成「佔位旅伴」並照常記帳，等他之後加入再認領，先前的支出紀錄會自動接上。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">步驟三：記錄支出</h2>
          <p className="leading-relaxed text-muted-foreground">
            每筆支出只需要三個資訊：金額、誰付的、誰要分攤。其他像分類、地點、備註都是選填。
          </p>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>金額與幣別：外幣支出直接選原本的幣別，系統會依匯率換算。</li>
            <li>付款人：先墊錢的那個人，不一定是主揪。</li>
            <li>分攤對象：可以只勾選部分旅伴，例如只有兩個人去吃的晚餐。</li>
          </ul>
          <p className="leading-relaxed text-muted-foreground">
            趕時間的時候可以用語音輸入，說「晚餐 350 元我付的大家分」；也可以拍發票讓系統自動填入金額與商家。
            兩種方式都還能手動修改，不確定的欄位留空即可。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">通知與資料可見範圍</h2>
          <p className="leading-relaxed text-muted-foreground">
            新增支出時可以選擇要不要發通知到群組，讓大家即時知道；不想被洗版的人可以在個人設定裡關閉通知。
            資料的可見範圍以旅程為單位：只有加入該旅程的成員看得到支出紀錄，其他旅程或群組成員看不到。
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">三個最常見的錯誤</h2>
          <ul className="list-disc space-y-1 pl-6 leading-relaxed text-muted-foreground">
            <li>
              <strong>忘記記錄代墊：</strong>先付錢的人沒記，最後結算時少收一筆。養成「付完就記」的習慣最保險。
            </li>
            <li>
              <strong>重複記錄：</strong>兩個人同時記同一筆午餐。記帳前先滑一下最近紀錄，或講好由一個人負責記。
            </li>
            <li>
              <strong>只記總額沒記品項：</strong>當下覺得方便，事後想拆帳或退費就查不到細項。金額較大的支出建議加備註。
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-foreground">什麼時候不建議用試算表</h2>
          <p className="leading-relaxed text-muted-foreground">
            試算表適合固定格式、一次性的計算，但多人同時編輯時常出現版本衝突：有人改了、有人沒更新，最後不知道哪一份才是對的。
            如果旅程中會持續新增支出、又希望每個人隨時看到最新結果，用會自動同步的工具會省下很多對帳時間。
          </p>
        </section>
      </article>
    </GuideArticle>
  )
}
