import { useEffect, useId, useState } from 'react'
import { Pause, RotateCcw } from 'lucide-react'
import './popular-text-reveal-mask.css'

export const REVEAL_MS = 2200
/** 相邻两个词的显现区间互相重叠的程度：1 为逐个接力，越大越连贯。 */
const OVERLAP = 2.5

/** 总进度（0–100）下第 index 个词露出的比例（0–1）；首词从 0 开始，末词在 100 时恰好完成。 */
export function wordReveal(progress: number, index: number, count: number) {
  const step = 100 / (count - 1 + OVERLAP)
  const ratio = (progress - index * step) / (step * OVERLAP)
  return Math.round(Math.max(0, Math.min(1, ratio)) * 1000) / 1000
}

export const revealedCount = (progress: number, count: number) =>
  Array.from({ length: count }, (_, i) => wordReveal(progress, i, count)).filter(ratio => ratio === 1).length

/** 每个词有自己的遮罩窗口，从窗口下沿升起；底线标出尚未显现的位置，随词出现而淡去。 */
export function RevealWords({ words, progress, playing }: { words: string[]; progress: number; playing: boolean }) {
  return (
    <span aria-hidden data-playing={playing} className="ptm-line flex flex-wrap gap-y-2">
      {words.map((word, i) => {
        const ratio = wordReveal(progress, i, words.length)
        return (
          <span key={i} className="relative overflow-hidden">
            <span className="ptm-word" style={{ transform: `translateY(${((1 - ratio) * 105).toFixed(1)}%)` }}>{word}</span>
            <span className="absolute inset-x-0 bottom-0 border-b-2 border-primary" style={{ opacity: 1 - ratio }} />
          </span>
        )
      })}
    </span>
  )
}

export const TITLE = ['海', '不说话，', '只是', '每天', '两次，', '把', '沙滩', '重新', '写', '一遍。']

export function PopularTextRevealMaskDemo({ initialProgress = 100 }: { initialProgress?: number }) {
  const uid = useId()
  const [progress, setProgress] = useState(initialProgress)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let start: number | null = null
    // 从当前进度接着播，停下后继续不会跳回开头
    const from = progress
    const tick = (now: number) => {
      start ??= now
      const next = Math.min(100, from + (now - start) / REVEAL_MS * 100)
      setProgress(next)
      if (next < 100) frame = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // 只在开始播放时读取一次起点
  }, [playing])

  function toggle() {
    if (playing) return setPlaying(false)
    // 降级时没有播放过程，直接给出完整标题
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setProgress(100)
    if (progress >= 100) setProgress(0)
    setPlaying(true)
  }

  const Icon = playing ? Pause : RotateCcw
  const done = revealedCount(progress, TITLE.length)
  return (
    <article className="rounded-lg border border-border bg-card p-5 text-card-foreground">
      <h4 className="font-heading text-3xl">
        {/* 读屏始终读到完整标题，与显现进度无关 */}
        <span className="sr-only">{TITLE.join('')}</span>
        <RevealWords words={TITLE} progress={progress} playing={playing} />
      </h4>
      <p className="mt-4 text-sm text-muted-foreground">《海岸》冬季号卷首语，作者周屿</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4">
        <button type="button" onClick={toggle} className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2">
          <Icon aria-hidden className="size-icon" />{playing ? '停在这里' : progress < 100 && progress > 0 ? '接着播' : '重播'}
        </button>
        <div className="flex min-w-40 flex-1 items-center gap-3 text-sm">
          <label htmlFor={`${uid}-range`} className="shrink-0">进度</label>
          <input
            id={`${uid}-range`}
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(progress)}
            aria-valuetext={`已显现 ${done} 个词，共 ${TITLE.length} 个`}
            onChange={event => {
              setPlaying(false)
              setProgress(Number(event.target.value))
            }}
            className="h-touch min-w-0 flex-1 cursor-pointer rounded-md accent-primary outline-offset-2 outline-ring focus-visible:outline-2"
          />
          <span aria-hidden className="w-10 shrink-0 text-end font-numeric tabular-nums text-muted-foreground">{Math.round(progress)}%</span>
        </div>
      </div>
    </article>
  )
}
