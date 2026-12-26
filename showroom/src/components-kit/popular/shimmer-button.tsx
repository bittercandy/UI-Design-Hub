import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import './shimmer-button.css'

const PULL = 6

/** 外层感应区保持不动，只有按钮本体被吸引，避免边缘来回抖动。 */
export function ShimmerButton({ busy = false, onClick, children }: { busy?: boolean; onClick: () => void; children: ReactNode }) {
  const button = useRef<HTMLButtonElement>(null)

  function attract(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || !button.current) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width * 2 - 1) * PULL
    const y = ((event.clientY - box.top) / box.height * 2 - 1) * PULL
    button.current.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
  }

  return (
    <span className="inline-block" onPointerMove={attract} onPointerLeave={() => button.current?.style.removeProperty('translate')}>
      <button
        ref={button}
        type="button"
        aria-busy={busy}
        aria-disabled={busy}
        onClick={() => { if (!busy) onClick() }}
        className="sb-button min-h-touch cursor-pointer rounded-lg bg-primary px-6 font-strong text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2 aria-disabled:cursor-progress"
      >
        <span aria-hidden className="sb-sweep" />
        <span className="relative">{children}</span>
      </button>
    </span>
  )
}

const STEPS = {
  idle: { label: '生成周报', status: '将汇总本周完成的 28 篇稿件' },
  working: { label: '正在生成', status: '正在汇总 28 篇稿件' },
  done: { label: '重新生成', status: '周报已存入草稿箱' }
}

export function ShimmerButtonDemo() {
  const [step, setStep] = useState<keyof typeof STEPS>('idle')

  useEffect(() => {
    if (step !== 'working') return
    const timer = setTimeout(() => setStep('done'), 2400)
    return () => clearTimeout(timer)
  }, [step])

  return (
    <div className="grid gap-4 py-6 text-center text-foreground">
      <ShimmerButton busy={step === 'working'} onClick={() => setStep('working')}>
        {/* 三个文案叠在同一格，切换时按钮宽度不变 */}
        <span className="grid">
          {Object.entries(STEPS).map(([key, { label }]) => (
            <span key={key} className={`col-start-1 row-start-1 ${key === step ? '' : 'invisible'}`}>{label}</span>
          ))}
        </span>
      </ShimmerButton>
      <p role="status" className="text-sm text-muted-foreground"><span key={step}>{STEPS[step].status}</span></p>
    </div>
  )
}
