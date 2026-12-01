const DEFAULT_SITE_URL = "https://wander-wallet-app.vercel.app"

/** Trailing slash in a base URL produces `//` in every canonical link. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL).replace(/\/+$/, "")
export const SITE_NAME = "Wander Wallet"
export const SITE_TAGLINE = "旅遊分帳神器"
export const DEFAULT_DESCRIPTION =
  "免費旅行分帳工具！輕鬆記錄旅遊支出，自動計算誰該付誰多少錢。支援多人分帳、多幣別、AI 發票辨識、語音記帳。在 LINE 群組中一鍵分享，讓出遊不再為錢煩惱。"
export const DEFAULT_KEYWORDS = [
  // 中文關鍵字
  "分帳",
  "旅遊分帳",
  "記帳",
  "共同支出",
  "AA制",
  "出遊記帳",
  "群組分帳",
  "多人分帳",
  "旅行記帳",
  "費用分攤",
  "結算",
  "LINE 分帳",
  "免費分帳 App",
  // 英文關鍵字
  "travel expense",
  "split bill",
  "expense tracker",
  "group expense",
  "travel budget",
  "bill splitter",
]
export const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined

export function absoluteUrl(path = "/"): string {
  if (path === "/") return SITE_URL
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}
