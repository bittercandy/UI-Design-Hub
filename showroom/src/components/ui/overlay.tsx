import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn'

export function Dialog({ open, onClose, title, description, children, footer }: {
  open: boolean; onClose: () => void; title: string; description?: string; children?: ReactNode; footer?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); prev?.focus() }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-overlay p-4 sm:items-center" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="dlg-title" tabIndex={-1}
        className="sr-pop w-full max-w-md outline-none" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div>
            <h2 id="dlg-title" className="sr-h text-lg">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          <button type="button" aria-label="关闭对话框" onClick={onClose} className="-m-1 rounded-sm p-1 text-muted-foreground hover:bg-accent max-md:min-h-touch max-md:min-w-touch"><X className="size-4" /></button>
        </div>
        {children && <div className="px-6 pt-4">{children}</div>}
        {footer && <div className="flex flex-wrap justify-end gap-2 px-6 pt-6 pb-6">{footer}</div>}
      </div>
    </div>
  )
}

export function Tooltip({ label, children, side = 'top' }: { label: string; children: ReactNode; side?: 'top' | 'bottom' }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span role="tooltip" className={cn('pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 rounded-sm bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100',
        side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2')}>{label}</span>
    </span>
  )
}

export function Menu({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  if (!open) return null
  return <div role="menu" className={cn('sr-pop absolute z-30 min-w-40 p-1', className)}>{children}</div>
}
export function MenuItem({ children, onClick, danger, icon }: { children: ReactNode; onClick?: () => void; danger?: boolean; icon?: ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      className={cn('flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground max-md:min-h-touch',
        danger && 'text-destructive hover:text-destructive')}>
      {icon}{children}
    </button>
  )
}
