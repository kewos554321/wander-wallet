import type { ReactNode } from "react"
import { AdminShell } from "@/components/admin/admin-shell"

export default function DemoAdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell demo>{children}</AdminShell>
}
