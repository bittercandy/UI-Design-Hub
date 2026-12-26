import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ArrowUp, Crown, Download, Eye, Hand, RotateCcw, ScrollText, Shuffle, Star, Undo2 } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { AXES, catalog, lookOf, lookTitle, SCENE_GROUPS, sceneOf, type Look, type Mode } from '../lib/catalog'
import {
  advance, BLIND_TAGS, canAdvance, choose, createSession, currentRound, isRated, rate, results, shortlist, toggleTag,
  type BlindSession, type Candidate, type Rating, type Round
} from '../lib/blind'
import { nearestPreset } from '../lib/distance'
import { mulberry32, newSeed, sampleDistinct } from '../lib/random'
import type { AppState, Page, Viewport } from '../lib/url'
import { cn } from '../lib/cn'
import { Segmented } from './controls'
import { Preview } from './Preview'
import { download, type Actions } from './state'

// —— 滑卡判定（纯函数，见 tests/blind-gestures.test.ts）——

export type Verdict = 'drop' | 'keep' | 'star'

/** 三个方向只是 1–5 分的快捷方式，不新增会话字段；outline = 未达阈值，solid = 松手即生效 */
export const VERDICTS = {
  drop: { score: 1, label: '淘汰', place: 'top-6 right-5 rotate-12', outline: 'border-destructive bg-background text-destructive', solid: 'border-destructive bg-destructive text-destructive-foreground' },
  keep: { score: 4, label: '保留', place: 'top-6 left-5 -rotate-12', outline: 'border-primary bg-background text-primary', solid: 'border-primary bg-primary text-primary-foreground' },
  star: { score: 5, label: '高分', place: 'bottom-8 left-1/2 -translate-x-1/2', outline: 'border-warning bg-background text-warning', solid: 'border-warning bg-warning text-warning-foreground' }
} as const satisfies Record<Verdict, { score: number; label: string; place: string; outline: string; solid: string }>

export interface CardSize { w: number; h: number }
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** 触发距离随卡片尺寸变化，并限制在拇指容易划到的范围内 */
export const swipeThreshold = ({ w, h }: CardSize) => ({ x: clamp(w * 0.28, 72, 140), y: clamp(h * 0.2, 72, 140) })

/** 位移更大的轴胜出（相等时算横向）；下滑没有含义，始终回弹 */
export function judgeSwipe(dx: number, dy: number, size: CardSize): { verdict: Verdict | null; progress: number; commit: boolean } {
  const limit = swipeThreshold(size)
  const horizontal = Math.abs(dx) >= Math.abs(dy)
  const verdict: Verdict | null = horizontal ? (dx < 0 ? 'drop' : dx > 0 ? 'keep' : null) : dy < 0 ? 'star' : null
  const progress = verdict ? Math.min(1, horizontal ? Math.abs(dx) / limit.x : -dy / limit.y) : 0
  return { verdict, progress, commit: progress >= 1 }
}

/** 减少动态效果时卡片不位移、不旋转，只靠印章反馈 */
export const dragTransform = (dx: number, dy: number, reduced: boolean) =>
  reduced ? 'none' : `translate(${dx}px, ${dy}px) rotate(${clamp(dx * 0.05, -12, 12)}deg)`

export const exitTransform = (v: Verdict) =>
  v === 'star' ? 'translate(0%, -130%) rotate(0deg)' : `translate(${v === 'drop' ? -130 : 130}%, 0%) rotate(${v === 'drop' ? -14 : 14}deg)`

export type BlindKey =
  | { type: 'verdict'; verdict: Verdict } | { type: 'score'; score: number } | { type: 'step'; delta: 1 | -1 } | { type: 'undo' }

/** 滑卡模式 ←/→/↑ 直接裁决；桌面端 ←/→ 沿用原有的切换方案，↑ 等同按 5 */
export function blindKey(e: { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }, stacked: boolean): BlindKey | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null
  if (/^[1-5]$/.test(e.key)) return { type: 'score', score: Number(e.key) }
  switch (e.key) {
    case 'ArrowLeft': return stacked ? { type: 'verdict', verdict: 'drop' } : { type: 'step', delta: -1 }
    case 'ArrowRight': return stacked ? { type: 'verdict', verdict: 'keep' } : { type: 'step', delta: 1 }
    case 'ArrowUp': return stacked ? { type: 'verdict', verdict: 'star' } : { type: 'score', score: VERDICTS.star.score }
    case 'z': case 'Z': case 'Backspace': return { type: 'undo' }
    default: return null
  }
}

/** 从 from 之后循环找下一套未评分方案；全部评完返回 active.length */
export function nextUnrated(round: Round, from: number): number {
  const n = round.active.length
  for (let i = 1; i <= n; i++) {
    const j = (from + i) % n
    if (!isRated(round.ratings[round.active[j]])) return j
  }
  return n
}

export interface UndoEntry { round: number; key: string; prev: Rating | undefined; verdict?: Verdict }

export const undoEntry = (s: BlindSession, key: string, verdict?: Verdict): UndoEntry => {
  const round = currentRound(s)
  return { round: round.index, key, prev: round.ratings[key], verdict }
}

/** 只回滚分数，之后点的标签保留；跨轮或已揭晓的记录不生效 */
export function undoScore(s: BlindSession, entry: UndoEntry): BlindSession {
  const round = currentRound(s)
  if (s.stage === 'reveal' || round.index !== entry.round || !round.active.includes(entry.key)) return s
  const { [entry.key]: now, ...rest } = round.ratings
  const tags = now?.tags ?? []
  const ratings = entry.prev || tags.length ? { ...rest, [entry.key]: { score: entry.prev?.score ?? 0, tags } } : rest
  return { ...s, rounds: [...s.rounds.slice(0, -1), { ...round, ratings }] }
}

const coarse = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(pointer: coarse)') : null
const useCoarsePointer = () => useSyncExternalStore(
  cb => { coarse?.addEventListener('change', cb); return () => coarse?.removeEventListener('change', cb) },
  () => coarse?.matches ?? false,
  () => false)

// —— 滑卡界面 ——

const EXIT_MS = 260
const SPRING = 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)'

export function Stamp({ verdict, progress }: { verdict: Verdict; progress: number }) {
  const v = VERDICTS[verdict]
  return (
    <span aria-hidden="true" data-stamp={verdict} style={{ opacity: progress }}
      className={cn('pointer-events-none absolute z-10 rounded-md border-2 px-4 py-1 text-xl font-strong', v.place, progress >= 1 ? v.solid : v.outline)}>
      {v.label}
    </span>
  )
}

/**
 * 卡片堆：当前卡在上，下一张未评方案的真实样板页垫在下面预加载。
 * 样板页在 iframe 里，会吞掉指针事件，所以滑卡时关掉它的命中；要看整页时切到「滚动整页」，仍可拖卡片标题栏。
 */
function SwipeDeck({ cards, current, next, leaving, returning, mode, page, vp, reduced, onVerdict, empty }: {
  cards: Candidate[]; current?: Candidate; next?: Candidate
  leaving: { key: string; verdict: Verdict } | null; returning: { verdict: Verdict } | null
  mode: Mode; page: Page; vp: Viewport | 'fluid'; reduced: boolean; onVerdict: (v: Verdict) => void; empty: ReactNode
}) {
  const top = useRef<HTMLElement>(null)
  const start = useRef<{ id: number; x: number; y: number; size: CardSize } | null>(null)
  const [drag, setDrag] = useState<{ key: string; dx: number; dy: number; size: CardSize } | null>(null)
  const [scrolling, setScrolling] = useState<string | null>(null)
  const live = drag && drag.key === current?.key ? drag : null
  const swipe = live && judgeSwipe(live.dx, live.dy, live.size)

  // 撤销：卡片从刚才飞出的方向回到牌堆
  useLayoutEffect(() => {
    if (!returning || reduced) return
    const anim = top.current?.animate([{ transform: exitTransform(returning.verdict) }, { transform: 'none' }], { duration: 320, easing: 'ease-out' })
    return () => anim?.cancel()
  }, [returning, reduced])

  const down = (e: ReactPointerEvent<HTMLElement>, key: string) => {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('button')) return
    const size = { w: e.currentTarget.offsetWidth, h: e.currentTarget.offsetHeight }
    start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, size }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ key, dx: 0, dy: 0, size })
  }
  const move = (e: ReactPointerEvent, key: string) => {
    const s = start.current
    if (s?.id === e.pointerId) setDrag({ key, dx: e.clientX - s.x, dy: e.clientY - s.y, size: s.size })
  }
  const cancel = (e: ReactPointerEvent) => {
    if (start.current?.id !== e.pointerId) return
    start.current = null
    setDrag(null)
  }
  const up = (e: ReactPointerEvent) => {
    const s = start.current
    if (s?.id !== e.pointerId) return
    cancel(e)
    const { verdict, commit } = judgeSwipe(e.clientX - s.x, e.clientY - s.y, s.size)
    if (verdict && commit) onVerdict(verdict)
  }

  return (
    <div className="relative isolate min-h-0 min-w-0 flex-1 overflow-hidden" data-swipe-deck="">
      {!current && <div className="absolute inset-3 flex flex-col items-center justify-center gap-3 text-center">{empty}</div>}
      {/* 始终按 active 顺序输出：已挂载的 iframe 不会被移动 DOM，也就不会重新加载 */}
      {cards.map(c => {
        const role = c.key === current?.key ? 'current' : c.key === leaving?.key ? 'leaving' : c.key === next?.key ? 'next' : null
        if (!role) return null
        const isTop = role === 'current'
        const scrollable = isTop && scrolling === c.key
        const lift = swipe && !reduced ? swipe.progress : 0
        const transform = role === 'leaving' ? exitTransform(leaving!.verdict)
          : role === 'next' ? `translate(0px, ${12 * (1 - lift)}px) scale(${0.94 + 0.06 * lift})`
          : live ? dragTransform(live.dx, live.dy, reduced) : 'none'
        const transition = reduced ? 'none' : role === 'leaving' ? `transform ${EXIT_MS}ms ease-out` : live ? 'none' : SPRING
        return (
          <article key={c.key} ref={isTop ? top : undefined} data-card={role} inert={!isTop} aria-label={c.label}
            onPointerDown={isTop ? e => down(e, c.key) : undefined} onPointerMove={isTop ? e => move(e, c.key) : undefined}
            onPointerUp={isTop ? up : undefined} onPointerCancel={isTop ? cancel : undefined} onLostPointerCapture={isTop ? cancel : undefined}
            style={{ transform, transition }}
            className={cn('absolute inset-x-3 top-3 bottom-6 flex origin-bottom flex-col overflow-hidden rounded-lg border border-border bg-background shadow-md select-none',
              role === 'leaving' ? 'pointer-events-none z-30' : isTop ? 'z-20 cursor-grab active:cursor-grabbing' : 'z-10')}>
            <div className="flex h-11 shrink-0 touch-none items-center justify-between border-b border-border pl-3">
              <p className="font-strong">{c.label}</p>
              <button type="button" aria-pressed={scrollable} onClick={() => setScrolling(scrollable ? null : c.key)}
                className={cn('inline-flex h-11 items-center gap-1.5 px-3 text-sm', scrollable ? 'text-primary' : 'text-muted-foreground')}>
                {scrollable ? <Hand className="size-4" /> : <ScrollText className="size-4" />}{scrollable ? '返回滑卡' : '滚动整页'}
              </button>
            </div>
            <div className={cn('relative flex min-h-0 flex-1', !scrollable && 'touch-none')}>
              <Preview look={c.look} mode={mode} page={page} vp={vp} label={c.label} className={cn('flex-1', !scrollable && 'pointer-events-none')} />
              {isTop && swipe?.verdict && <Stamp verdict={swipe.verdict} progress={swipe.progress} />}
              {role === 'leaving' && <Stamp verdict={leaving!.verdict} progress={1} />}
            </div>
          </article>
        )
      })}
    </div>
  )
}

function VerdictButtons({ onVerdict, disabled }: { onVerdict: (v: Verdict) => void; disabled: boolean }) {
  return (
    <div role="group" aria-label="裁决当前方案" className="grid grid-cols-3 gap-2">
      {([['drop', ArrowLeft, 'ArrowLeft'], ['star', ArrowUp, 'ArrowUp'], ['keep', ArrowRight, 'ArrowRight']] as const).map(([v, Icon, key]) => (
        <button key={v} type="button" disabled={disabled} onClick={() => onVerdict(v)} aria-keyshortcuts={key}
          aria-label={`${VERDICTS[v].label}，记 ${VERDICTS[v].score} 分`}
          className={cn('inline-flex h-11 items-center justify-center gap-1.5 rounded-md border text-sm font-strong disabled:opacity-40', v === 'keep' ? VERDICTS[v].solid : VERDICTS[v].outline)}>
          {v !== 'keep' && <Icon className="size-4" />}{VERDICTS[v].label}{v === 'keep' && <Icon className="size-4" />}
        </button>
      ))}
    </div>
  )
}

function Setup({ mode, stacked, onStart }: { mode: Mode; stacked: boolean; onStart: (s: BlindSession) => void }) {
  const [source, setSource] = useState<BlindSession['source']>('all')
  const [scenes, setScenes] = useState<string[]>(['PRO', 'DATA'])
  const [n, setN] = useState(10)
  const pool = catalog.presets.filter(p => source !== 'scene' || scenes.includes(sceneOf(p)))
  const size = source === 'random' ? n : pool.length
  const start = () => {
    const seed = newSeed()
    const looks: Look[] = source === 'random'
      ? sampleDistinct(n, [mode], mulberry32(seed)).map(dims => ({ base: nearestPreset(dims).preset.id, dims }))
      : pool.map(lookOf)
    const note = source === 'all' ? `全部 ${catalog.presets.length} 套基准预设` : source === 'scene'
      ? '场景：' + SCENE_GROUPS.filter(g => scenes.includes(g.id)).map(g => g.label).join('、') : `随机抽取 ${n} 套有效组合`
    onStart(createSession({ looks, seed, source, note, mode }))
  }
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 overflow-y-auto px-6 py-10 max-md:px-4 max-md:py-6">
      <div>
        <h2 className="text-xl font-strong">匿名盲选</h2>
        <p className="mt-1 text-muted-foreground">隐藏预设名与维度，只看样板页打分。每轮淘汰后半段，剩 3 套进入终选，最后揭晓真实组合。</p>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-strong">候选池</legend>
        {([['all', `全部 ${catalog.presets.length} 套基准预设`], ['scene', '按场景筛选基准预设'], ['random', '从 794 个有效组合中随机抽取']] as const).map(([id, label]) => (
          <label key={id} className={cn('flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 max-md:min-h-11', source === id ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-accent/60')}>
            <input type="radio" name="pool" checked={source === id} onChange={() => setSource(id)} className="size-4 accent-[var(--primary)]" />
            {label}
          </label>
        ))}
      </fieldset>
      {source === 'scene' && (
        <div className="flex flex-wrap gap-2">
          {SCENE_GROUPS.map(g => {
            const on = scenes.includes(g.id)
            const count = catalog.presets.filter(p => sceneOf(p) === g.id).length
            return (
              <button key={g.id} type="button" aria-pressed={on} onClick={() => setScenes(s => on ? s.filter(x => x !== g.id) : [...s, g.id])}
                className={cn('h-8 rounded-full border px-3 text-sm max-md:h-11', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}>
                {g.label} {count}
              </button>
            )
          })}
        </div>
      )}
      {source === 'random' && (
        <label className="flex items-center gap-4">
          <span className="shrink-0">抽取数量</span>
          <input type="range" min={8} max={12} value={n} onChange={e => setN(Number(e.target.value))} className="flex-1 accent-[var(--primary)]" />
          <span className="w-10 text-right font-mono">{n} 套</span>
        </label>
      )}
      <div className="flex items-center gap-3">
        <button type="button" disabled={size < 3} onClick={start}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-primary-foreground hover:bg-primary/88 disabled:opacity-40 max-md:h-11">
          <Shuffle className="size-4" />开始盲选（{size} 套）
        </button>
        {size < 3 && <span className="text-sm text-destructive">至少需要 3 套候选，再多选一个场景。</span>}
      </div>
      <p className="text-sm text-muted-foreground">样板页、视口与深浅色沿用顶栏当前设置（{mode === 'dark' ? '深色' : '浅色'}），盲选过程中保持不变，保证公平。{stacked
        ? <>左滑淘汰（{VERDICTS.drop.score} 分），右滑保留（{VERDICTS.keep.score} 分），上滑高分（{VERDICTS.star.score} 分），每轮按得分留下前一半。键盘可用 <kbd>←/→/↑</kbd> 裁决，<kbd>Z</kbd> 撤销。</>
        : <>快捷键：<kbd>←/→</kbd> 切换方案，<kbd>1–5</kbd> 打分，<kbd>↑</kbd> 记 5 分，<kbd>Z</kbd> 撤销上次打分。</>}</p>
    </div>
  )
}

function Score({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div role="radiogroup" aria-label="评分" className="flex gap-1">
      {[1, 2, 3, 4, 5].map(v => (
        <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={`${v} 分`} onClick={() => onChange(v)}
          className={cn('inline-flex size-10 items-center justify-center rounded-md border transition-colors max-md:size-11',
            v <= value ? 'border-warning bg-warning/12 text-warning' : 'border-border text-muted-foreground hover:bg-accent')}>
          <Star className={cn('size-4', v <= value && 'fill-current')} />
        </button>
      ))}
    </div>
  )
}

function Reveal({ session, onApply, onRestart }: { session: BlindSession; onApply: (l: Look) => void; onRestart: () => void }) {
  const rows = results(session)
  const maxTags = Math.max(1, ...rows.flatMap(r => Object.values(r.tags)))
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-6 py-8 max-md:px-3 max-md:py-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="mr-auto">
            <h2 className="text-xl font-strong">揭晓</h2>
            <p className="text-sm text-muted-foreground">{session.note} · {session.rounds.length} 轮 · 种子 {session.seed}</p>
          </div>
          <button type="button" onClick={() => download('shortlist.json', JSON.stringify(shortlist(session), null, 2) + '\n', 'application/json')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/88 max-md:h-11">
            <Download className="size-4" />导出 shortlist.json
          </button>
          <button type="button" onClick={onRestart} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-accent max-md:h-11">
            <RotateCcw className="size-4" />再来一轮
          </button>
        </div>
        <div className="mt-6 overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-strong">匿名名</th><th className="px-3 py-2 font-strong">真实组合</th>
                {session.rounds.map(r => <th key={r.index} className="px-2 py-2 text-center font-strong">第 {r.index} 轮</th>)}
                <th className="px-3 py-2 text-right font-strong">均分</th><th className="px-3 py-2 font-strong">标签</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.candidate.key} className={cn('border-t border-border', r.final && 'bg-warning/8')}>
                  <td className="px-3 py-2 whitespace-nowrap">{r.final && <Crown className="mr-1 inline size-4 text-warning" />}{r.candidate.label}</td>
                  <td className="px-3 py-2">
                    <p className="font-strong">{lookTitle(r.candidate.look)}</p>
                    <p className="font-mono text-xs text-muted-foreground">{AXES.map(a => r.candidate.look.dims[a]).join(' × ')}</p>
                  </td>
                  {r.scores.map((s, i) => <td key={i} className="px-2 py-2 text-center font-mono">{s ?? <span className="text-muted-foreground">·</span>}</td>)}
                  <td className="px-3 py-2 text-right font-mono">{r.average.toFixed(2)}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(r.tags).map(([t, c]) => (
                        <span key={t} className="rounded-sm bg-muted px-1.5 text-xs" style={{ opacity: 0.55 + 0.45 * (c / maxTags) }}>{t}{c > 1 && ` ×${c}`}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-2 py-2">
                    <button type="button" onClick={() => onApply(r.candidate.look)} title="在浏览模式打开"
                      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"><Eye className="size-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function Blind({ state, actions, session, setSession, mobile }: {
  state: AppState; actions: Actions; session: BlindSession | null; setSession: (s: BlindSession | null) => void; mobile: boolean
}) {
  const [focus, setFocus] = useState(0)
  const [history, setHistory] = useState<UndoEntry[]>([])
  const [leaving, setLeaving] = useState<{ key: string; verdict: Verdict } | null>(null)
  const [returning, setReturning] = useState<{ verdict: Verdict } | null>(null)
  const [notice, setNotice] = useState('')
  const reduced = useReducedMotion()
  const touch = useCoarsePointer()
  // 桌面终选是三栏并排对比，没有「当前卡片」，触控大屏也沿用
  const stacked = mobile || (touch && session?.stage !== 'final')
  const round = session ? currentRound(session) : null
  const active = useMemo(() => session && round ? round.active.map(k => session.candidates.find(c => c.key === k)!) : [], [session, round])
  const idx = Math.min(focus, Math.max(0, active.length - 1))
  // 滑卡模式下 focus === active.length 表示本轮卡片已滑完
  const done = stacked && !!round && focus >= active.length
  const current = done ? undefined : active[idx]
  const rating = current && round ? round.ratings[current.key] : undefined
  const mode: Mode = session?.mode ?? (state.split ? 'light' : state.mode)

  // 换轮时在绘制前归位，避免闪出上一轮的「评完」状态；刷新后从第一套未评方案继续
  useLayoutEffect(() => {
    setFocus(stacked && round ? nextUnrated(round, -1) : 0)
    setHistory([]); setLeaving(null); setReturning(null)
  }, [session?.rounds.length])

  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => setLeaving(null), EXIT_MS)
    return () => clearTimeout(t)
  }, [leaving])

  // 自动切到下一张时，手机端方案条跟着滚到当前项
  const chip = useRef<HTMLButtonElement>(null)
  useEffect(() => { chip.current?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [current?.key])

  const give = (key: string, score: number) => {
    if (!session) return
    setHistory(h => [...h, undoEntry(session, key)])
    setSession(rate(session, key, score))
  }
  const decide = (verdict: Verdict) => {
    if (!session || !current) return
    const { score, label } = VERDICTS[verdict]
    const rated = rate(session, current.key, score)
    const to = nextUnrated(currentRound(rated), idx)
    setHistory(h => [...h, undoEntry(session, current.key, verdict)])
    setSession(rated)
    setFocus(to)
    setReturning(null)
    setLeaving(reduced ? null : { key: current.key, verdict })
    setNotice(`${current.label} 已记为${label}（${score} 分）。${active[to] ? `当前：${active[to].label}` : '本轮已全部评完'}`)
  }
  const undo = () => {
    const last = history.at(-1)
    if (!session || !last) return
    setHistory(h => h.slice(0, -1))
    setSession(undoScore(session, last))
    setFocus(active.findIndex(c => c.key === last.key))
    setLeaving(null)
    setReturning(last.verdict ? { verdict: last.verdict } : null)
    setNotice(`已撤销 ${active.find(c => c.key === last.key)?.label ?? ''} 的评分`)
  }

  useEffect(() => {
    if (!session || session.stage === 'reveal') return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      const action = blindKey(e, stacked)
      if (!action) return
      // 拦住外壳的 ←/→ 切预设；长按不连续裁决或撤销
      e.stopImmediatePropagation()
      if (action.type === 'step') return setFocus(i => (Math.min(i, active.length - 1) + action.delta + active.length) % active.length)
      e.preventDefault()
      if (e.repeat) return
      if (action.type === 'undo') undo()
      else if (action.type === 'verdict') decide(action.verdict)
      else if (current) give(current.key, action.score)
    }
    addEventListener('keydown', onKey, { capture: true })
    return () => removeEventListener('keydown', onKey, { capture: true })
  })

  if (!session) return <div className="flex min-h-0 flex-1 overflow-y-auto"><Setup mode={state.split ? 'light' : state.mode} stacked={stacked} onStart={setSession} /></div>
  if (session.stage === 'reveal') {
    return <Reveal session={session} onRestart={() => setSession(null)}
      onApply={look => actions.patch({ look, mode: session.mode, split: false, view: 'browse' })} />
  }

  const ratedCount = active.filter(c => isRated(round!.ratings[c.key])).length
  const ready = canAdvance(session)
  const eliminate = active.length - Math.max(3, Math.ceil(active.length / 2))
  const final = session.stage === 'final'

  const tagButtons = current && BLIND_TAGS.map(t => {
    const on = rating?.tags.includes(t)
    return (
      <button key={t} type="button" aria-pressed={on} onClick={() => setSession(toggleTag(session, current.key, t))}
        className={cn('h-8 shrink-0 rounded-full border px-3 text-sm max-md:h-11', on ? 'border-foreground bg-foreground text-background' : 'border-border hover:bg-accent')}>{t}</button>
    )
  })

  const panel = stacked ? (
    <div className="flex flex-col gap-2">
      <VerdictButtons onVerdict={decide} disabled={!current} />
      <div className="flex flex-wrap items-center justify-between gap-1">
        <button type="button" disabled={!history.length} onClick={undo} aria-keyshortcuts="Z Backspace"
          className="inline-flex h-11 items-center gap-1 rounded-md px-1 text-xs hover:bg-accent disabled:opacity-40">
          <Undo2 className="size-4" />撤销上一张
        </button>
        {current && <Score value={rating?.score ?? 0} onChange={v => give(current.key, v)} />}
      </div>
      {current && <div className={cn('flex gap-1.5', mobile ? 'shell-scroll overflow-x-auto' : 'flex-wrap')}>{tagButtons}</div>}
    </div>
  ) : current && (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-lg font-strong">{current.label}</p>
        <Score value={rating?.score ?? 0} onChange={v => give(current.key, v)} />
      </div>
      <div className="flex flex-wrap gap-1.5">{tagButtons}</div>
    </div>
  )

  const following = stacked ? active[nextUnrated(round!, idx)] : undefined

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <p role="status" className="sr-only">{notice}</p>
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-2 text-sm">
        <span className="font-strong">{final ? '终选' : `第 ${round!.index} 轮`}</span>
        <span className="text-muted-foreground">{session.note} · 已评 {ratedCount}/{active.length}</span>
        {!mobile && !final && (
          <Segmented label="切换方案" size="sm" value={current?.key ?? ''} onChange={k => setFocus(active.findIndex(c => c.key === k))}
            options={active.map(c => ({ id: c.key, label: <span className="flex items-center gap-1">{c.label.replace('方案 ', '')}{isRated(round!.ratings[c.key]) && <span className="size-1.5 rounded-full bg-success" />}</span> }))} />
        )}
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => { if (confirm('放弃当前盲选进度？')) setSession(null) }} className="h-8 rounded-md px-2 text-muted-foreground hover:bg-accent max-md:h-11">放弃</button>
          <button type="button" disabled={!ready} onClick={() => setSession(advance(session))}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-primary-foreground hover:bg-primary/88 disabled:opacity-40 max-md:h-11">
            {final ? '按评分揭晓' : `进入下一轮（淘汰 ${eliminate} 套）`}<ArrowRight className="size-4" />
          </button>
        </div>
      </div>

      {final && !mobile ? (
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-px bg-border">
          {active.map((c, i) => {
            const r = round!.ratings[c.key]
            return (
              <section key={c.key} className="flex min-h-0 min-w-0 flex-col bg-background" onFocus={() => setFocus(i)}>
                <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
                  <span className="font-strong">{c.label}</span>
                  <div className="ml-auto"><Score value={r?.score ?? 0} onChange={v => { setFocus(i); give(c.key, v) }} /></div>
                </div>
                <Preview look={c.look} mode={mode} page={state.page} vp={state.vp} group="blind-final" label={c.label} className="flex-1" />
                <button type="button" onClick={() => setSession(choose(session, c.key))}
                  className="m-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border text-sm hover:bg-accent">
                  <Crown className="size-4" />就选这一套
                </button>
              </section>
            )
          })}
        </div>
      ) : (
        <div className={cn('flex min-h-0 flex-1', mobile ? 'flex-col' : 'flex-row')}>
          {mobile && (
            <div className="shell-scroll flex shrink-0 gap-1.5 overflow-x-auto border-b border-border px-3 py-2">
              {active.map((c, i) => (
                <button key={c.key} ref={c === current ? chip : undefined} type="button" onClick={() => setFocus(i)} aria-pressed={c === current}
                  className={cn('flex h-11 shrink-0 items-center gap-1 rounded-md border px-3 text-sm', c === current ? 'border-primary ring-1 ring-primary' : 'border-border')}>
                  {c.label}{isRated(round!.ratings[c.key]) && <span className="size-1.5 rounded-full bg-success" />}
                </button>
              ))}
            </div>
          )}
          {stacked ? (
            <SwipeDeck cards={active} current={current} next={following === current ? undefined : following} leaving={leaving} returning={returning}
              mode={mode} page={state.page} vp={mobile ? 'fluid' : state.vp} reduced={reduced} onVerdict={decide}
              empty={<>
                <p className="text-lg font-strong">{active.length} 套都评完了</p>
                <p className="text-sm text-muted-foreground">{final ? '按得分揭晓，或从上方点开一套直接选定。' : `留下得分靠前的 ${active.length - eliminate} 套进入下一轮。`}</p>
                <button type="button" onClick={() => setSession(advance(session))}
                  className="inline-flex h-11 items-center gap-1.5 rounded-md bg-primary px-5 text-primary-foreground hover:bg-primary/88">
                  {final ? '按评分揭晓' : '进入下一轮'}<ArrowRight className="size-4" />
                </button>
              </>} />
          ) : current && <Preview key={current.key} look={current.look} mode={mode} page={state.page} vp={mobile ? 'fluid' : state.vp} label={current.label} className="min-h-0 flex-1" />}
          <aside className={cn('shrink-0 border-border bg-background p-4', mobile ? 'border-t max-md:p-3' : 'w-80 border-l')}>
            {panel}
            {final && mobile && current && (
              <button type="button" onClick={() => setSession(choose(session, current.key))}
                className="mt-3 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-border text-sm hover:bg-accent">
                <Crown className="size-4" />就选{current.label}
              </button>
            )}
            {!mobile && (
              <div className="mt-6 flex gap-2">
                <button type="button" onClick={() => setFocus((idx - 1 + active.length) % active.length)} className="h-9 flex-1 rounded-md border border-border text-sm hover:bg-accent">上一个</button>
                <button type="button" onClick={() => setFocus((idx + 1) % active.length)} className="h-9 flex-1 rounded-md border border-border text-sm hover:bg-accent">下一个</button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
