import { useEffect, useState } from 'react'
import { RotateCcw, Square } from 'lucide-react'
import './ai-thinking-skeleton.css'

/** 骨架条盖在尚未写出的文字上，文字先占好位置，逐行揭示时高度不变。 */
export function AiThinkingSkeleton({ status, busy, lines, written }: {
  status: string
  busy: boolean
  lines: string[]
  written: number
}) {
  return (
    <div className="grid gap-4">
      <p role="status" className="flex items-center gap-2 text-sm">
        <span aria-hidden className="flex gap-1" data-busy={busy}>
          {[0, 1, 2].map(dot => <span key={dot} className="ts-dot size-1.5 rounded-full bg-primary" />)}
        </span>
        {status}
      </p>
      <div aria-busy={busy} className="grid gap-2">
        {lines.map((line, i) => (
          <p key={line} className="relative">
            <span className={i < written ? '' : 'invisible'}>{line}</span>
            {i >= written && <span aria-hidden data-busy={busy} className="ts-bar rounded-md bg-muted" />}
          </p>
        ))}
      </div>
    </div>
  )
}

const LINES = [
  '本周最受欢迎的是人物稿，读者平均停留七分多钟。',
  '三篇城市题材都提到了即将消失的老店，可以合成专题。',
  '建议周六早晨推送长文，那时的完读率最高。'
]
const STATUS = ['正在读取 28 篇稿件', '正在归纳共同主题', '正在撰写摘要', '正在撰写摘要', '摘要已完成']
const LAST = STATUS.length - 1

export function AiThinkingSkeletonDemo() {
  const [step, setStep] = useState(0)
  const [stopped, setStopped] = useState(false)
  const busy = !stopped && step < LAST

  useEffect(() => {
    if (!busy) return
    const timer = setTimeout(() => setStep(step + 1), 1400)
    return () => clearTimeout(timer)
  }, [busy, step])

  function toggle() {
    if (busy) return setStopped(true)
    setStep(0)
    setStopped(false)
  }

  const Icon = busy ? Square : RotateCcw
  return (
    <div className="grid gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <AiThinkingSkeleton status={stopped ? '已停止生成' : STATUS[step]} busy={busy} lines={LINES} written={Math.max(0, step - 1)} />
      <button
        type="button"
        onClick={toggle}
        className="inline-flex min-h-control-md cursor-pointer items-center gap-2 justify-self-start rounded-md border border-input px-3 text-sm outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2"
      >
        <Icon aria-hidden className="size-icon" />{busy ? '停止生成' : '重新生成'}
      </button>
    </div>
  )
}
