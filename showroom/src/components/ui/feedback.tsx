import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { cn } from '../../lib/cn'

type AlertTone = 'info' | 'success' | 'warning' | 'destructive'
const alertIcon = { info: Info, success: CircleCheck, warning: TriangleAlert, destructive: CircleAlert }
const alertTone: Record<AlertTone, string> = {
  info: 'border-info/40 bg-info/8 [&_svg]:text-info',
  success: 'border-success/40 bg-success/8 [&_svg]:text-success',
  warning: 'border-warning/45 bg-warning/10 [&_svg]:text-warning',
  destructive: 'border-destructive/45 bg-destructive/8 [&_svg]:text-destructive'
}

export function Alert({ tone = 'info', title, children, onClose }: { tone?: AlertTone; title: string; children?: ReactNode; onClose?: () => void }) {
  const Icon = alertIcon[tone]
  return (
    <div role={tone === 'destructive' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-md border px-4 py-3 text-foreground', alertTone[tone])}>
      <Icon className="mt-0.5 size-icon shrink-0" aria-hidden />
      <div className="flex-1">
        <p className="font-strong">{title}</p>
        {children && <div className="mt-0.5 text-sm text-muted-foreground">{children}</div>}
      </div>
      {onClose && <button type="button" aria-label="关闭提示" onClick={onClose} className="-m-1 self-start rounded-sm p-1 hover:bg-accent max-md:min-h-touch max-md:min-w-touch"><X className="size-4 text-muted-foreground!" /></button>}
    </div>
  )
}

export function Progress({ value, tone = 'primary', label }: { value: number; tone?: 'primary' | 'success' | 'warning' | 'destructive'; label?: string }) {
  const bar = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning', destructive: 'bg-destructive' }[tone]
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}
      className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn('h-full rounded-full transition-[width]', bar)} style={{ width: `${value}%` }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('rounded-sm bg-muted motion-safe:animate-pulse', className)} />
}

export interface ToastItem { id: number; tone: AlertTone; title: string; body?: string }
export function ToastStack({ items, onClose }: { items: ToastItem[]; onClose: (id: number) => void }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-xs max-w-full flex-col gap-2">
      {items.map(t => {
        const Icon = alertIcon[t.tone]
        return (
          <div key={t.id} className={cn('sr-pop pointer-events-auto flex gap-3 px-4 py-3', alertTone[t.tone].split(' ').filter(c => c.startsWith('[&')).join(' '))}>
            <Icon className="mt-0.5 size-icon shrink-0" aria-hidden />
            <div className="flex-1">
              <p className="text-sm font-strong">{t.title}</p>
              {t.body && <p className="text-sm text-muted-foreground">{t.body}</p>}
            </div>
            <button type="button" aria-label="关闭通知" onClick={() => onClose(t.id)} className="-m-1 self-start rounded-sm p-1 hover:bg-accent"><X className="size-4 text-muted-foreground!" /></button>
          </div>
        )
      })}
    </div>
  )
}
