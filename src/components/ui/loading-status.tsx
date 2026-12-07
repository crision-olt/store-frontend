import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

type LoadingStatusProps = {
  label: string
  children: ReactNode
  className?: string
}

export function LoadingStatus({ label, children, className }: LoadingStatusProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(className)}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}
