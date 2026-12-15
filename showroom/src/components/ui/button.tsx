import type { ButtonHTMLAttributes } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '../../lib/cn'

export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<ButtonVariant, string> = {
  default: 'sr-btn-solid bg-primary text-primary-foreground hover:bg-primary/88 data-[force=hover]:bg-primary/88',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-accent data-[force=hover]:bg-accent',
  outline: 'sr-btn-outline bg-background text-foreground hover:bg-accent hover:text-accent-foreground data-[force=hover]:bg-accent',
  ghost: 'sr-btn-ghost text-foreground hover:bg-accent hover:text-accent-foreground data-[force=hover]:bg-accent',
  destructive: 'sr-btn-solid bg-destructive text-destructive-foreground hover:bg-destructive/88 data-[force=hover]:bg-destructive/88',
  link: 'sr-btn-link text-primary underline-offset-4 hover:underline data-[force=hover]:underline px-0!'
}
const sizes: Record<ButtonSize, string> = {
  sm: 'h-control-sm px-3 text-sm gap-1.5',
  md: 'h-control-md px-4 text-sm gap-2',
  lg: 'h-control-lg px-6 text-base gap-2',
  icon: 'size-control-md justify-center'
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  /** 演示用：强制展示悬停/按下/焦点态 */
  force?: 'hover' | 'pressed' | 'focus'
}

export function Button({ variant = 'default', size = 'md', loading, force, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      data-force={force}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'sr-btn inline-flex shrink-0 items-center justify-center whitespace-nowrap font-strong select-none max-md:min-h-touch',
        'disabled:pointer-events-none disabled:opacity-50',
        force === 'focus' && 'outline-2 outline-offset-2 outline-ring',
        variants[variant], sizes[size], className)}
      {...rest}>
      {loading && <LoaderCircle className="size-icon motion-safe:animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
