import type { ReactNode } from "react"
import Link from "next/link"

export interface Crumb {
  label: string
  href?: string
}

/**
 * Shared chrome for every guide page: top bar, breadcrumb, content column and
 * a small footer. Keeps the article pages focused on their content.
 */
export function GuideShell({
  breadcrumb,
  children,
}: {
  breadcrumb: Crumb[]
  children: ReactNode
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-6">
          <Link href="/" className="font-semibold text-foreground">
            Wander Wallet
          </Link>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            回到首頁
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-10">
        <nav aria-label="麵包屑" className="mb-6 text-sm text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-2">
            {breadcrumb.map((crumb, index) => (
              <li key={`${crumb.label}-${index}`} className="flex items-center gap-2">
                {index > 0 ? <span aria-hidden="true">›</span> : null}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-foreground">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-foreground">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        {children}
      </main>

      <footer className="border-t px-6 py-8">
        <div className="mx-auto flex max-w-2xl flex-wrap gap-4 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            首頁
          </Link>
          <Link href="/guide" className="hover:text-foreground">
            旅遊分帳教學
          </Link>
        </div>
      </footer>
    </div>
  )
}
