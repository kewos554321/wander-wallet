"use client"

import { AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

// One error presentation for both expense flows. The optional action lets the
// single-expense form keep its "查看" jump while the AI batch footer omits it.
export interface FormErrorBarProps {
  message: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function FormErrorBar({ message, actionLabel = "查看", onAction, className }: FormErrorBarProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-v2-sm bg-v2-danger-wash px-2.5 py-2",
        className ?? "mb-2",
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-v2-danger" aria-hidden="true" />
      <p role="alert" className="m-0 min-w-0 flex-1 text-[12px] font-semibold leading-4 text-v2-danger">{message}</p>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="min-h-[44px] shrink-0 self-center px-1 text-[12px] font-bold text-v2-danger underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-v2-danger"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
