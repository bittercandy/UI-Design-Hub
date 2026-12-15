import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type Tone = 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'info' | 'destructive' | 'brand'
const tones: Record<Tone, string> = {
  default: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  outline: 'border border-border text-foreground',
  success: 'bg-success text-success-foreground',
  warning: 'bg-warning text-warning-foreground',
  info: 'bg-info text-info-foreground',
  destructive: 'bg-destructive text-destructive-foreground',
  brand: 'bg-brand text-brand-foreground'
}
/** 状态徽标：柔和底色版本，用于表格状态列 */
const soft: Record<Tone, string> = {
  default: 'bg-primary/12 text-primary',
  secondary: 'bg-secondary text-secondary-foreground',
  outline: 'border border-border text-muted-foreground',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/14 text-warning',
  info: 'bg-info/12 text-info',
  destructive: 'bg-destructive/12 text-destructive',
  brand: 'bg-brand/12 text-brand'
}

export function Badge({ tone = 'default', subtle, className, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone; subtle?: boolean }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-strong whitespace-nowrap',
    subtle ? soft[tone] : tones[tone], className)} {...rest} />
}

export function Dot({ tone }: { tone: Tone }) {
  const color: Record<Tone, string> = {
    default: 'bg-primary', secondary: 'bg-muted-foreground', outline: 'bg-border', success: 'bg-success',
    warning: 'bg-warning', info: 'bg-info', destructive: 'bg-destructive', brand: 'bg-brand'
  }
  return <span aria-hidden className={cn('inline-block size-2 rounded-full', color[tone])} />
}
