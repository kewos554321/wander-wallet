import Link from "next/link"
import { guidePath, type Guide } from "@/lib/seo/guides"

export function GuideCard({ guide }: { guide: Guide }) {
  return (
    <Link
      href={guidePath(guide.slug)}
      className="block rounded-xl border border-border/50 bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
    >
      <h3 className="font-semibold text-foreground">{guide.title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{guide.description}</p>
    </Link>
  )
}
