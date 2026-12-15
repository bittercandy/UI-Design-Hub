import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Check, ChevronDown, CircleAlert } from 'lucide-react'
import { cn } from '../../lib/cn'

export function Label({ htmlFor, children, required, className }: { htmlFor?: string; children: ReactNode; required?: boolean; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn('text-sm font-strong text-foreground', className)}>
      {children}{required && <span className="ml-0.5 text-destructive" aria-hidden>*</span>}
    </label>
  )
}

export function Field({ label, hint, error, required, children, id }: {
  label: string; hint?: string; error?: string; required?: boolean; id: string; children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} required={required}>{label}</Label>
      {children}
      {error
        ? <p id={id + '-msg'} className="flex items-center gap-1 text-sm text-destructive"><CircleAlert className="size-4" aria-hidden />{error}</p>
        : hint && <p id={id + '-msg'} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}

const control = 'sr-field w-full text-base text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-55 disabled:bg-muted'

export function Input({ className, invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input aria-invalid={invalid || undefined} className={cn(control, 'h-control-md px-3 max-md:min-h-touch', className)} {...rest} />
}

export function Textarea({ className, invalid, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea aria-invalid={invalid || undefined} className={cn(control, 'min-h-24 px-3 py-2 leading-relaxed', className)} {...rest} />
}

export function Select({ className, children, invalid, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <div className="relative">
      <select aria-invalid={invalid || undefined} className={cn(control, 'h-control-md appearance-none pr-9 pl-3 max-md:min-h-touch', className)} {...rest}>
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  )
}

export function Checkbox({ label, checked, onChange, disabled, description }: {
  label: string; checked: boolean; onChange?: (v: boolean) => void; disabled?: boolean; description?: string
}) {
  const id = useId()
  return (
    <label htmlFor={id} className={cn('flex items-start gap-2.5 max-md:min-h-touch max-md:items-center', disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer')}>
      <span className="relative mt-0.5 inline-flex size-4.5 shrink-0 items-center justify-center max-md:mt-0">
        <input id={id} type="checkbox" className="peer sr-field absolute inset-0 m-0 size-full cursor-[inherit] appearance-none rounded-sm checked:border-primary checked:bg-primary"
          checked={checked} disabled={disabled} onChange={e => onChange?.(e.target.checked)} />
        <Check aria-hidden className="pointer-events-none relative size-3.5 text-primary-foreground opacity-0 peer-checked:opacity-100" strokeWidth={3} />
      </span>
      <span className="flex flex-col">
        <span className="text-sm text-foreground">{label}</span>
        {description && <span className="text-xs text-muted-foreground">{description}</span>}
      </span>
    </label>
  )
}

export function Radio({ name, label, checked, onChange, disabled }: {
  name: string; label: string; checked: boolean; onChange?: () => void; disabled?: boolean
}) {
  const id = useId()
  return (
    <label htmlFor={id} className={cn('flex items-center gap-2.5 max-md:min-h-touch', disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer')}>
      <span className="relative inline-flex size-4.5 shrink-0 items-center justify-center">
        <input id={id} type="radio" name={name} className="peer sr-field absolute inset-0 m-0 size-full cursor-[inherit] appearance-none rounded-full! checked:border-primary"
          checked={checked} disabled={disabled} onChange={() => onChange?.()} />
        <span aria-hidden className="relative size-2 rounded-full bg-primary opacity-0 peer-checked:opacity-100" />
      </span>
      <span className="text-sm text-foreground">{label}</span>
    </label>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange?: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange?.(!checked)}
      className={cn('group inline-flex items-center gap-2.5 text-sm text-foreground max-md:min-h-touch', disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer')}>
      <span className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors',
        checked ? 'bg-primary' : 'bg-input')}>
        <span className={cn('inline-block size-4 rounded-full bg-background shadow-sm transition-transform',
          checked ? 'translate-x-4.5' : 'translate-x-0.5')} />
      </span>
      {label}
    </button>
  )
}
