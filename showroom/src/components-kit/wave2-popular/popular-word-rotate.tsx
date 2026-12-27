import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import './popular-word-rotate.css'

const HOLD_MS = 2800

/** 首尾相接的下标移动，step 可为负。 */
export const rotateIndex = (index: number, step: number, count: number) => ((index + step) % count + count) % count

/** 所有词叠在同一格占位，宽度取最长者，轮换时前后文字不移动。 */
export function WordRotate({ words, index }: { words: string[]; index: number }) {
  return (
    <span className="inline-grid text-primary">
      {words.map(word => <span key={word} aria-hidden className="invisible col-start-1 row-start-1">{word}</span>)}
      <span className="sr-only">{words[index]}</span>
      <span key={index} aria-hidden className="col-start-1 row-start-1">
        {[...words[index]].map((char, i) => (
          <span key={i} className="pwr-char" style={{ animationDelay: `${i * 60}ms` }}>{char}</span>
        ))}
      </span>
    </span>
  )
}

const WORDS = ['夜班护士', '远洋水手', '早班司机', '守林老人']
const BUTTON = 'min-h-control-md min-w-control-md cursor-pointer items-center justify-center rounded-md border border-input bg-card text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2'

export function PopularWordRotateDemo({ initialIndex = 0, initialPlaying = true }: { initialIndex?: number; initialPlaying?: boolean }) {
  const [index, setIndex] = useState(initialIndex)
  const [playing, setPlaying] = useState(initialPlaying)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!playing || held || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => setIndex(rotateIndex(index, 1, WORDS.length)), HOLD_MS)
    return () => clearTimeout(timer)
  }, [playing, held, index])

  // 手动切换后停止轮播，避免刚选中的词又被换掉
  function go(step: number) {
    setPlaying(false)
    setIndex(rotateIndex(index, step, WORDS.length))
  }

  const Icon = playing ? Pause : Play
  return (
    <div className="grid gap-5 text-foreground">
      {/* 自动轮播时不播报，手动切换时才读出新句子 */}
      <p
        aria-live={playing ? 'off' : 'polite'}
        aria-atomic
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        className="font-heading text-3xl"
      >
        写给<WordRotate words={WORDS} index={index} />的信
      </p>
      <div role="group" aria-label="切换收信人" className="flex items-center gap-2">
        <button type="button" aria-label="上一位" onClick={() => go(-1)} className={`inline-flex ${BUTTON}`}><ChevronLeft aria-hidden className="size-icon" /></button>
        <button type="button" aria-label={playing ? '暂停轮播' : '继续轮播'} onClick={() => setPlaying(!playing)} className={`pwr-toggle inline-flex ${BUTTON}`}><Icon aria-hidden className="size-icon" /></button>
        <button type="button" aria-label="下一位" onClick={() => go(1)} className={`inline-flex ${BUTTON}`}><ChevronRight aria-hidden className="size-icon" /></button>
        <span className="ms-1 font-numeric text-sm tabular-nums text-muted-foreground">{index + 1} / {WORDS.length}</span>
      </div>
    </div>
  )
}
