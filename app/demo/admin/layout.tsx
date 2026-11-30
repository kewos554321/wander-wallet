import type { ReactNode } from "react"
import { AdminShell } from "@/components/admin/admin-shell"

export default function DemoAdminLayout({ children }: { children: ReactNode }) {
  return (
    <div data-ui="v1" className="min-h-screen bg-background font-sans text-foreground">
      <AdminShell demo>{children}</AdminShell>
    </div>
  )
}
