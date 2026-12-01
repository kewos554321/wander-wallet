import type { ReactNode } from "react"
import { NO_INDEX_METADATA } from "@/lib/seo/metadata"

// Internal brand preview page: not part of the public site.
export const metadata = NO_INDEX_METADATA

export default function BrandPreviewLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
