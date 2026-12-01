#!/usr/bin/env node
/**
 * Generates public/og-image.png (1200x630) used by OpenGraph/Twitter cards.
 *
 * Text is rendered into SVG first so the layout stays declarative; sharp only
 * rasterises it. Re-run `npm run seo:og` after changing the copy or the site
 * domain, and commit the regenerated PNG.
 */
import { mkdir } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import sharp from "sharp"

const WIDTH = 1200
const HEIGHT = 630
const DEFAULT_SITE_URL = "https://wander-wallet-app.vercel.app"
const OUTPUT = path.resolve(process.cwd(), "public/og-image.png")

const chips = [
  { label: "多幣別", x: 80, width: 170 },
  { label: "AI 發票辨識", x: 270, width: 240 },
  { label: "語音記帳", x: 530, width: 190 },
  { label: "自動結算", x: 740, width: 190 },
]

const chipMarkup = chips
  .map(
    (chip) => `
  <rect x="${chip.x}" y="450" width="${chip.width}" height="64" rx="32" fill="#ffffff" fill-opacity="0.16" />
  <text x="${chip.x + chip.width / 2}" y="491" text-anchor="middle" font-size="26" fill="#ffffff" font-family="PingFang TC, Noto Sans TC, sans-serif">${chip.label}</text>`
  )
  .join("")

/** Same source as lib/seo/site.ts, so switching domains only needs the env var. */
export function siteHost() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL).replace(/\/+$/, "")
  try {
    return new URL(siteUrl).host
  } catch {
    return siteUrl.replace(/^https?:\/\//, "")
  }
}

export function buildSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5eb4b0" />
      <stop offset="1" stop-color="#2f6f6b" />
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)" />
  <circle cx="1070" cy="70" r="230" fill="#ffffff" fill-opacity="0.08" />
  <circle cx="90" cy="610" r="190" fill="#ffffff" fill-opacity="0.07" />

  <rect x="80" y="80" width="88" height="88" rx="26" fill="#ffffff" fill-opacity="0.95" />
  <text x="124" y="143" text-anchor="middle" font-size="52" font-weight="700" fill="#3f8f8b" font-family="PingFang TC, Noto Sans TC, sans-serif">W</text>

  <text x="80" y="292" font-size="80" font-weight="700" fill="#ffffff" font-family="PingFang TC, Noto Sans TC, sans-serif">旅遊分帳神器</text>
  <text x="80" y="364" font-size="36" fill="#e8f6f5" font-family="PingFang TC, Noto Sans TC, sans-serif">Wander Wallet · 在 LINE 群組輕鬆分帳</text>
  ${chipMarkup}
  <text x="80" y="586" font-size="24" fill="#d8eeec" font-family="PingFang TC, Noto Sans TC, sans-serif">${siteHost()}</text>
</svg>`
}

async function main() {
  await mkdir(path.dirname(OUTPUT), { recursive: true })
  await sharp(Buffer.from(buildSvg())).png({ compressionLevel: 9 }).toFile(OUTPUT)

  const meta = await sharp(OUTPUT).metadata()
  if (meta.width !== WIDTH || meta.height !== HEIGHT) {
    console.error(`Unexpected og image size: ${meta.width}x${meta.height}`)
    process.exit(1)
  }

  const info = await sharp(OUTPUT).toBuffer({ resolveWithObject: true })

  console.log(`public/og-image.png ${meta.width}x${meta.height} (${Math.round(info.info.size / 1024)}KB)`)
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : ""
if (entry === import.meta.url) await main()
