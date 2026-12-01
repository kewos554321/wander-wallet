import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo/site"
import { GUIDES, guidePath } from "@/lib/seo/guides"

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()

  // 公開頁面（不需登入）。Hash URLs are ignored by crawlers, so only real
  // routes belong here.
  return [
    {
      url: absoluteUrl("/"),
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absoluteUrl("/guide"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...GUIDES.map((guide) => ({
      url: absoluteUrl(guidePath(guide.slug)),
      lastModified: new Date(guide.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ]
}
