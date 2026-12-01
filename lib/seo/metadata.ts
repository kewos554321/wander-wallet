import type { Metadata } from "next"
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_KEYWORDS,
  GOOGLE_SITE_VERIFICATION,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_URL,
  absoluteUrl,
} from "./site"

const OG_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} - ${SITE_TAGLINE}`,
  type: "image/png",
}

export function rootMetadata(): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${SITE_NAME} - ${SITE_TAGLINE} | LINE 群組分帳 App`,
      template: `%s | ${SITE_NAME}`,
    },
    description: DEFAULT_DESCRIPTION,
    keywords: DEFAULT_KEYWORDS,
    authors: [{ name: `${SITE_NAME} Team` }],
    creator: `${SITE_NAME} Team`,
    publisher: SITE_NAME,
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    category: "Finance",
    classification: "Travel, Finance, Productivity",
    ...(GOOGLE_SITE_VERIFICATION
      ? { verification: { google: GOOGLE_SITE_VERIFICATION } }
      : {}),
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    alternates: {
      canonical: "/",
      languages: {
        "zh-TW": absoluteUrl("/"),
      },
    },
    openGraph: {
      type: "website",
      locale: "zh_TW",
      url: SITE_URL,
      siteName: SITE_NAME,
      title: `${SITE_NAME} - ${SITE_TAGLINE} | 免費群組分帳 App`,
      description:
        "免費旅行分帳工具！自動計算誰該付誰多少錢，支援多人分帳、多幣別、AI 發票辨識。在 LINE 群組中一鍵分享。",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${SITE_NAME} - ${SITE_TAGLINE}`,
      description: "免費旅行分帳工具！自動計算分帳，支援 AI 發票辨識、語音記帳。",
      images: ["/og-image.png"],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: SITE_NAME,
    },
    appLinks: {
      web: {
        url: SITE_URL,
        should_fallback: true,
      },
    },
  }
}

export function guideMetadata(input: {
  title: string
  description: string
  path: string
  publishedAt: string
  updatedAt?: string
}): Metadata {
  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical: input.path,
    },
    openGraph: {
      type: "article",
      title: input.title,
      description: input.description,
      url: input.path,
      images: [OG_IMAGE],
      publishedTime: input.publishedAt,
      modifiedTime: input.updatedAt ?? input.publishedAt,
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: ["/og-image.png"],
    },
  }
}

export const NO_INDEX_METADATA: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
}
