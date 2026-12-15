import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn'

export function Segmented<T extends string | number>({ value, options, onChange, label, className, size = 'md' }: {
  value: T; options: { id: T; label: ReactNode; title?: string; disabled?: boolean }[]
  onChange: (v: T) => void; label: string; className?: string; size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex shrink-0 rounded-md bg-muted p-0.5', className)}>
      {options.map(o => (
        <button key={String(o.id)} type="button" role="radio" aria-checked={value === o.id} title={o.title} disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={cn('inline-flex items-center justify-center gap-1.5 rounded-[calc(var(--radius)*0.75)] whitespace-nowrap transition-colors disabled:opacity-40',
            size === 'sm' ? 'h-7 px-2 text-xs' : 'h-8 px-2.5 text-sm', 'max-md:h-11 max-md:min-w-11 max-md:px-3',
            value === o.id ? 'bg-background font-strong text-foreground shadow-[0_1px_2px_var(--shade-ink)]' : 'text-muted-foreground hover:text-foreground')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function IconBtn({ className, active, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button"
      className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40 max-md:size-11',
        active && 'bg-accent text-foreground', className)}
      {...rest} />
  )
}

export function ModeBtn({ active, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button" aria-pressed={active}
      className={cn('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm whitespace-nowrap transition-colors',
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground', className)}
      {...rest}>{children}</button>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-border bg-background px-1 font-mono text-[11px] leading-4 text-muted-foreground">{children}</kbd>
}
