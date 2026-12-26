import { useEffect, useId, useReducer, useRef, useState } from 'react'
import { Check, RotateCcw, Undo2, X } from 'lucide-react'
import './popular-ai-citation-diff.css'

export type Source = { id: string; title: string; quote: string }
export type AnswerPart = { text: string; cite?: number }

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

/** 悬停或聚焦时预览来源，点击固定，Esc 收起；固定后移开指针仍然保留。 */
export function CitedAnswer({ parts, sources, initialPinned = null }: {
  parts: AnswerPart[]
  sources: Source[]
  initialPinned?: number | null
}) {
  const uid = useId()
  const [pinned, setPinned] = useState(initialPinned)
  const [preview, setPreview] = useState<number | null>(null)
  const active = preview ?? pinned

  return (
    <div
      className="grid gap-3"
      onKeyDown={event => {
        if (event.key !== 'Escape' || active === null) return
        event.stopPropagation()
        setPinned(null)
        setPreview(null)
      }}
    >
      <p>
        {parts.map(({ text, cite }) => (
          <span key={text}>
            {text}
            {cite !== undefined && (
              <button
                type="button"
                aria-label={`来源 ${cite + 1}，${sources[cite].title}`}
                aria-pressed={pinned === cite}
                aria-describedby={`${uid}-source-${cite}`}
                onPointerEnter={event => { if (event.pointerType === 'mouse') setPreview(cite) }}
                onPointerLeave={() => setPreview(null)}
                onFocus={() => setPreview(cite)}
                onBlur={() => setPreview(null)}
                onClick={() => {
                  setPinned(pinned === cite ? null : cite)
                  setPreview(null)
                }}
                className={`pcd-cite mx-1 inline-flex size-5 items-center justify-center rounded-sm bg-secondary align-text-top font-numeric text-xs text-secondary-foreground hover:bg-primary hover:text-primary-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground ${FOCUS}`}
              >
                {cite + 1}
              </button>
            )}
          </span>
        ))}
      </p>
      <div className="grid rounded-md bg-muted px-4 py-3 text-sm text-foreground">
        <p className={`pcd-source col-start-1 row-start-1 self-center text-muted-foreground ${active === null ? '' : 'invisible opacity-0'}`}>悬停或点按数字角标，查看这句话的出处</p>
        {sources.map(({ id, title, quote }, i) => (
          <div key={id} id={`${uid}-source-${i}`} data-active={active === i} className={`pcd-source col-start-1 row-start-1 ${active === i ? '' : 'invisible opacity-0'}`}>
            <p className="font-strong">{title}</p>
            <p className="mt-1 text-muted-foreground">{quote}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export type DiffSegment = { type: 'keep' | 'del' | 'ins'; text: string }
export type DiffState = { phase: 'streaming' | 'review' | 'accepted' | 'rejected'; written: number }
export type DiffAction = 'tick' | 'finish' | 'accept' | 'reject' | 'undo' | 'restart'

/** 原文 = 保留 + 删除，改写 = 保留 + 新增。 */
export const diffText = (segments: DiffSegment[], side: 'before' | 'after') => segments
  .filter(({ type }) => type !== (side === 'before' ? 'ins' : 'del')).map(({ text }) => text).join('')

/** 改写写完之前不能接受或拒绝；决定之后可以撤销，也可以重新生成。 */
export function diffReducer(total: number) {
  return (state: DiffState, action: DiffAction): DiffState => {
    const decided = state.phase === 'accepted' || state.phase === 'rejected'
    switch (action) {
      case 'tick': {
        if (state.phase !== 'streaming') return state
        const written = Math.min(total, state.written + 1)
        return { phase: written === total ? 'review' : 'streaming', written }
      }
      case 'finish': return state.phase === 'streaming' ? { phase: 'review', written: total } : state
      case 'accept': return state.phase === 'review' ? { ...state, phase: 'accepted' } : state
      case 'reject': return state.phase === 'review' ? { ...state, phase: 'rejected' } : state
      case 'undo': return decided ? { ...state, phase: 'review' } : state
      case 'restart': return decided ? { phase: 'streaming', written: 0 } : state
    }
  }
}

const STATUS: Record<DiffState['phase'], string> = {
  streaming: '正在改写',
  review: '改写完成，等你决定',
  accepted: '已接受改写',
  rejected: '已保留原文'
}
const ACTION = `inline-flex min-h-touch items-center gap-2 rounded-md border px-4 text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${FOCUS}`
const PLAIN = 'border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'

/** 尚未写出的文字先透明占位，流式输出时高度不变。 */
export function StreamingDiff({ segments, initialState = { phase: 'streaming', written: 0 } }: {
  segments: DiffSegment[]
  initialState?: DiffState
}) {
  const total = [...diffText(segments, 'after')].length
  const [{ phase, written }, dispatch] = useReducer(diffReducer(total), initialState)
  const footer = useRef<HTMLDivElement>(null)
  const acted = useRef(false)
  const streaming = phase === 'streaming'
  const decided = phase === 'accepted' || phase === 'rejected'

  useEffect(() => {
    if (!streaming) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return dispatch('finish')
    const timer = setTimeout(() => dispatch('tick'), 90)
    return () => clearTimeout(timer)
  }, [streaming, written])

  // 决定后按钮会换一组，把焦点接到新按钮上；流式结束这类自动变化不抢焦点
  useEffect(() => {
    if (!acted.current) return
    acted.current = false
    footer.current?.querySelector('button')?.focus()
  }, [phase])

  function decide(action: DiffAction) {
    if (streaming) return
    acted.current = true
    dispatch(action)
  }

  let offset = 0
  const proposal = segments.filter(({ type }) => type !== 'del').map((segment, i) => {
    const start = offset
    const chars = [...segment.text]
    offset += chars.length
    const body = streaming
      ? chars.map((char, j) => <span key={j} className="pcd-char" data-written={start + j < written}>{char}</span>)
      : segment.text
    if (segment.type === 'keep') return <span key={i}>{body}</span>
    // 高亮底色随首字出现，避免提前露出改动位置
    return <ins key={i} className={`underline underline-offset-4 ${start < written ? 'bg-success/15 decoration-success' : 'decoration-transparent'}`}>{body}</ins>
  })

  return (
    <div data-phase={phase} className="grid gap-4">
      <p role="status" className="text-sm text-muted-foreground">{STATUS[phase]}</p>
      {decided
        ? <p>{diffText(segments, phase === 'accepted' ? 'after' : 'before')}</p>
        : (
            <dl className="grid gap-3">
              <div>
                <dt className="text-sm text-muted-foreground">原文</dt>
                <dd className="mt-1">
                  {segments.filter(({ type }) => type !== 'ins').map(({ type, text }, i) => type === 'del'
                    ? <del key={i} className="bg-destructive/15 decoration-destructive">{text}</del>
                    : <span key={i}>{text}</span>)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">改写</dt>
                <dd aria-busy={streaming} className="mt-1">{proposal}</dd>
              </div>
            </dl>
          )}
      <div ref={footer} role="group" aria-label="处理改写" className="flex flex-wrap gap-2">
        {decided
          ? (
              <>
                <button key="undo" type="button" onClick={() => decide('undo')} className={`${ACTION} ${PLAIN}`}><Undo2 aria-hidden className="size-icon" />撤销</button>
                <button key="restart" type="button" onClick={() => decide('restart')} className={`${ACTION} ${PLAIN}`}><RotateCcw aria-hidden className="size-icon" />重新改写</button>
              </>
            )
          : (
              <>
                <button key="accept" type="button" aria-disabled={streaming} onClick={() => decide('accept')} className={`${ACTION} border-primary bg-primary text-primary-foreground`}><Check aria-hidden className="size-icon" />接受</button>
                <button key="reject" type="button" aria-disabled={streaming} onClick={() => decide('reject')} className={`${ACTION} ${PLAIN}`}><X aria-hidden className="size-icon" />拒绝</button>
              </>
            )}
      </div>
    </div>
  )
}

const SOURCES: Source[] = [
  { id: 'interview', title: '店主访谈录音，12 分 40 秒', quote: '“我是八五年春天盘下这间铺子的，那时候门口还没有路灯。”' },
  { id: 'registry', title: '个体工商户登记档案', quote: '登记日期为 1985 年 4 月 2 日，经营范围是钢笔修理与零售。' }
]
const ANSWER: AnswerPart[] = [
  { text: '开店时间可以写得更准确。店主说铺子是 1985 年春天盘下的', cite: 0 },
  { text: '，登记档案上的日期也能对上', cite: 1 },
  { text: '。' }
]
export const DIFF_SEGMENTS: DiffSegment[] = [
  { type: 'keep', text: '修笔铺开了' },
  { type: 'del', text: '四十多年' },
  { type: 'ins', text: '四十一年' },
  { type: 'keep', text: '，' },
  { type: 'del', text: '不久后就要' },
  { type: 'ins', text: '将在下个月' },
  { type: 'keep', text: '关门。' }
]

export function PopularAiCitationDiffDemo({ initialPinned = null, initialDiff }: { initialPinned?: number | null; initialDiff?: DiffState }) {
  return (
    <div className="grid grid-cols-1 gap-5 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <CitedAnswer parts={ANSWER} sources={SOURCES} initialPinned={initialPinned} />
      <div className="border-t border-border pt-5">
        <StreamingDiff segments={DIFF_SEGMENTS} initialState={initialDiff} />
      </div>
    </div>
  )
}
