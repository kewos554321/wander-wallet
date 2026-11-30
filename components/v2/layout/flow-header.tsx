import type { ReactNode } from "react"

// Shared shell for a flow screen: one header contract for the routed expense
// form (back chevron) and the AI overlay (close button), so the title size,
// height and side controls cannot drift apart.
export interface FlowHeaderProps {
  title: string
  /** Left control: a back link, a close button, or a spacer. */
  leading: ReactNode
  actions?: ReactNode
  titleClassName?: string
}

export function FlowHeader({ title, leading, actions, titleClassName }: FlowHeaderProps) {
  return (
    <div className="flex items-center justify-between border-b border-v2-line px-3.5 py-4">
      {leading}
      <h1 className={`m-0 font-v2-serif leading-6 tracking-[.15px] ${titleClassName ?? "text-base font-medium"}`}>{title}</h1>
      <div className="flex min-w-[34px] justify-end gap-1.5">{actions}</div>
    </div>
  )
}
