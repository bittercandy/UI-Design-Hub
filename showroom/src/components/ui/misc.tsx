import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Tabs<T extends string>({ items, value, onChange, className }: {
  items: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string
}) {
  return (
    <div role="tablist" className={cn('flex gap-1 border-b border-border', className)}>
      {items.map(item => (
        <button key={item.id} type="button" role="tab" aria-selected={value === item.id} onClick={() => onChange(item.id)}
          className={cn('-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors max-md:min-h-touch',
            value === item.id ? 'border-primary font-strong text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ name, tone = 0, size = 'md' }: { name: string; tone?: number; size?: 'sm' | 'md' }) {
  const bg = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'][tone % 5]
  return (
    <span aria-label={name} className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-strong text-primary-foreground',
      bg, size === 'sm' ? 'size-7 text-xs' : 'size-9 text-sm')}>{name.slice(-2)}</span>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-muted px-1.5 py-px text-xs text-muted-foreground">{children}</kbd>
}
