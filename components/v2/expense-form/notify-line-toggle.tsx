"use client"

import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

// The LINE notification checkbox is shown in two places (the single-expense
// form body and the AI batch footer); share the markup so the touch target and
// checked state cannot drift apart.
export interface NotifyLineToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  description: string
  className?: string
}

export function NotifyLineToggle({ checked, onChange, description, className }: NotifyLineToggleProps) {
  return (
    <label
      className={cn(
        "flex items-center gap-[10px] rounded-v2-md border border-v2-line bg-v2-surface px-[14px] py-3",
        className,
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-v2-check bg-v2-surface text-transparent peer-checked:border-v2-lake peer-checked:bg-v2-lake peer-checked:text-v2-on-lake"
      >
        <Check className="h-3 w-3" />
      </span>
      <span>
        <span className="block text-xs font-bold">通知 LINE 群組</span>
        <span className="mt-px block text-xs text-v2-ink-muted">{description}</span>
      </span>
    </label>
  )
}
