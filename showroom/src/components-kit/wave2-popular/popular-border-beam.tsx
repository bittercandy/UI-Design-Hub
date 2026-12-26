import { useEffect, useState, type ReactNode } from 'react'
import { ScanText, Square } from 'lucide-react'
import './popular-border-beam.css'

export type BeamPhase = 'idle' | 'scanning' | 'done'

/** 与样式中的 2000ms × 3 圈一致；用计时器收尾，关闭动画时流程也能走完。 */
export const SCAN_MS = 6000

/** 流光只表示“正在处理”，状态本身由卡片内的文字说明。 */
export function BorderBeamCard({ phase, children }: { phase: BeamPhase; children: ReactNode }) {
  return (
    <article data-phase={phase} aria-busy={phase === 'scanning'} className="pbb-card">
      <span aria-hidden className="pbb-edge" />
      <span aria-hidden className="pbb-orbit">
        <span className="pbb-arm" /><span className="pbb-arm" /><span className="pbb-arm" />
      </span>
      <div className="pbb-face p-5">{children}</div>
    </article>
  )
}

const COPY: Record<BeamPhase, { status: string; action: string }> = {
  idle: { status: '校对已停止，稿件没有改动', action: '开始校对' },
  scanning: { status: '正在核对 3,200 字中的人名、年份和引文', action: '停止校对' },
  done: { status: '校对完成，有 2 处年份需要你确认', action: '重新校对' }
}

export function PopularBorderBeamDemo({ initialPhase = 'scanning' }: { initialPhase?: BeamPhase }) {
  const [phase, setPhase] = useState(initialPhase)
  const scanning = phase === 'scanning'

  useEffect(() => {
    if (!scanning) return
    const timer = setTimeout(() => setPhase('done'), SCAN_MS)
    return () => clearTimeout(timer)
  }, [scanning])

  const Icon = scanning ? Square : ScanText
  return (
    <BorderBeamCard phase={phase}>
      <h4 className="text-xl">老城区的最后一家修笔铺</h4>
      <p role="status" className="mt-2 text-sm text-muted-foreground">{COPY[phase].status}</p>
      <button
        type="button"
        onClick={() => setPhase(scanning ? 'idle' : 'scanning')}
        className="mt-5 inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md border border-input bg-card px-4 text-sm outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2"
      >
        <Icon aria-hidden className="size-icon" />{COPY[phase].action}
      </button>
    </BorderBeamCard>
  )
}
