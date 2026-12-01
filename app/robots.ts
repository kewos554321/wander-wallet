import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo/site"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/projects",
        "/settings",
        "/demo",
        "/brand-preview",
        "/debug",
        "/signin",
        "/signup",
        "/register",
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  }
}
