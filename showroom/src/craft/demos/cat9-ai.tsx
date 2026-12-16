import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent, type ReactNode, type SyntheticEvent } from 'react'
import type { DemoMap, DemoProps } from '../types'
import './cat9-ai.css'

// AI 原生 UX · AI-Native UX：8 个可交互微型 Demo（全部前端模拟，不发任何网络请求）

/* ───────────────────────── 通用小工具（仅本文件） ───────────────────────── */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** reduced 时去掉动画类名 */
const fx = (reduced: boolean, cls: string) => (reduced ? '' : cls)

/** 统一管理定时器：卸载或重置时一次性清理，杜绝泄漏 */
function useTimers() {
  const store = useRef({ t: new Set<number>(), i: new Set<number>() })
  useEffect(() => {
    const s = store.current
    return () => {
      s.t.forEach(id => window.clearTimeout(id))
      s.i.forEach(id => window.clearInterval(id))
      s.t.clear(); s.i.clear()
    }
  }, [])
  return useMemo(() => ({
    after(ms: number, fn: () => void) {
      const id = window.setTimeout(() => { store.current.t.delete(id); fn() }, ms)
      store.current.t.add(id)
      return id
    },
    every(ms: number, fn: () => void) {
      const id = window.setInterval(fn, ms)
      store.current.i.add(id)
      return id
    },
    stop(id: number) {
      window.clearTimeout(id); window.clearInterval(id)
      store.current.t.delete(id); store.current.i.delete(id)
    },
    clearAll() {
      store.current.t.forEach(id => window.clearTimeout(id))
      store.current.i.forEach(id => window.clearInterval(id))
      store.current.t.clear(); store.current.i.clear()
    }
  }), [])
}

/** 舞台根容器 */
function Stage({ children, onKeyDown, label }: { children: ReactNode; onKeyDown?: (e: RKeyboardEvent<HTMLDivElement>) => void; label?: string }) {
  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 p-2.5 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      style={{ fontFamily: 'var(--typo-body)' }}
      tabIndex={onKeyDown ? 0 : undefined} onKeyDown={onKeyDown} aria-label={label} role={label ? 'group' : undefined}>
      {children}
    </div>
  )
}

/** 舞台顶部一行玩法提示（右侧留出卡片的交互微标与重播按钮位置） */
function Tip({ children }: { children: ReactNode }) {
  return <p className="shrink-0 truncate pr-24 text-[11px] leading-4 text-muted-foreground">{children}</p>
}

type Tone = 'primary' | 'outline' | 'ghost' | 'danger'
const TONE: Record<Tone, string> = {
  primary: 'border-transparent bg-primary text-primary-foreground hover:opacity-90',
  outline: 'border-border bg-card text-foreground hover:bg-accent',
  ghost: 'border-transparent bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
  danger: 'border-border bg-card text-destructive hover:bg-destructive/10'
}

/** 舞台内小按钮 */
function Btn({ children, onClick, tone = 'outline', label, disabled = false, pressed, className = '' }: {
  children: ReactNode; onClick: () => void; tone?: Tone; label?: string; disabled?: boolean; pressed?: boolean; className?: string
}) {
  return (
    <button type="button" aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}
      className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-45 ${TONE[tone]} ${className}`}>
      {children}
    </button>
  )
}

/** 线性小图标路径 */
const P = {
  check: 'M3.5 8.5l3 3 6-7',
  x: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  up: 'M8 13V3.5M4 7.5l4-4 4 4',
  spark: 'M8 1.5l1.6 4.9 4.9 1.6-4.9 1.6L8 14.5l-1.6-4.9L1.5 8l4.9-1.6z',
  plus: 'M8 3.5v9M3.5 8h9',
  chevron: 'M6 3.5L10.5 8 6 12.5',
  undo: 'M5.5 3L2.5 6l3 3M2.5 6h7a3.5 3.5 0 010 7H6',
  retry: 'M13 8a5 5 0 11-1.6-3.7M13 2.5v3h-3',
  warn: 'M8 2l6.5 11.5h-13zM8 6.5v3.5M8 12v.01',
  file: 'M4 1.5h5l3 3v10H4zM9 1.5v3h3',
  brain: 'M8 2.5v11M5.5 3a2.5 2.5 0 00-2.5 2.5c-1 .6-1 2.4 0 3-.8 1.4.2 3 1.7 3H8M10.5 3A2.5 2.5 0 0113 5.5c1 .6 1 2.4 0 3 .8 1.4-.2 3-1.7 3H8',
  lock: 'M4 7.5h8v6H4zM5.5 7.5V5.5a2.5 2.5 0 015 0v2'
}
function Ico({ d, className = 'size-3' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}

/** 运行中圈（reduced 时为静止的 3/4 圈） */
function Spinner({ reduced, className = 'size-3' }: { reduced: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`shrink-0 ${className} ${fx(reduced, 'c9-spin')}`} aria-hidden>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d={reduced ? 'M8 2a6 6 0 11-6 6' : 'M8 2a6 6 0 016 6'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** 生成中三点（reduced 时为静止省略号） */
function Dots({ reduced, label = '生成中' }: { reduced: boolean; label?: string }) {
  if (reduced) return <span className="text-muted-foreground">{label}…</span>
  return (
    <span role="status" aria-label={label} className="inline-flex h-4 items-center gap-1 text-muted-foreground">
      <span className="c9-dot" /><span className="c9-dot" /><span className="c9-dot" />
    </span>
  )
}

/* ───────────────────────── 1. 提示栏 + 意图芯片 ───────────────────────── */

const STARTERS = [
  { label: '起草邮件', text: '给团队写一封下周发布会的通知邮件' },
  { label: '总结要点', text: '总结这份季度报告的三个关键结论' },
  { label: '头脑风暴', text: '为新品燕麦拿铁想 5 个名字' }
]
const ACTIONS = [
  { label: '更简洁', reply: '已精简为一句话，仅保留时间、地点与行动项。' },
  { label: '更正式', reply: '已改为正式书面语气，并补全称谓与落款。' },
  { label: '译成英文', reply: 'Translated to English, idioms localized.' },
  { label: '列成要点', reply: '• 时间与地点  • 议程  • 需提前准备的材料' }
]

function PromptBar({ reduced }: DemoProps) {
  const timers = useTimers()
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [intent, setIntent] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ q: string; intent: string | null; a: string | null } | null>(null)
  const hasText = text.trim().length > 0
  const focus = () => inputRef.current?.focus({ preventScroll: true })

  const send = () => {
    const q = text.trim()
    if (!q) return
    const it = intent
    timers.clearAll()
    setMsg({ q, intent: it, a: null }); setText(''); setIntent(null)
    const reply = it ? ACTIONS.find(a => a.label === it)?.reply ?? '' : '好的，先给你一版初稿，可再点芯片微调。'
    timers.after(reduced ? 150 : 700, () => setMsg({ q, intent: it, a: reply }))
  }
  const onKey = (e: RKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); send() }
    // 空输入时退格删除意图 pill
    else if (e.key === 'Backspace' && text === '' && intent) { e.preventDefault(); setIntent(null) }
  }

  const chipCls = (on: boolean) => `inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] transition-colors ${on
    ? 'border-transparent bg-primary text-primary-foreground'
    : 'border-border bg-card text-foreground hover:bg-accent'}`

  return (
    <Stage>
      <Tip>点芯片填充 / 改写意图，回车发送</Tip>
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-1 overflow-hidden" aria-live="polite">
        {msg ? (
          <>
            <div key={`q-${msg.q}`} className={`ml-auto max-w-[88%] rounded-lg bg-primary px-2 py-1 text-[11px] leading-4 text-primary-foreground ${fx(reduced, 'c9-in')}`}>
              {msg.intent && <span className="mr-1 rounded bg-primary-foreground/20 px-1 font-medium">{msg.intent}</span>}
              {msg.q}
            </div>
            <div className={`mr-auto max-w-[88%] rounded-lg bg-muted px-2 py-1 text-[11px] leading-4 ${fx(reduced, 'c9-in')}`}>
              {msg.a ?? <Dots reduced={reduced} />}
            </div>
          </>
        ) : (
          <p className="m-auto max-w-[90%] text-center text-[11px] leading-4 text-muted-foreground">
            空输入时芯片是「起手建议」<br />有内容时变成「改写意图」
          </p>
        )}
      </div>

      <div key={hasText ? 'act' : 'start'} className={`flex shrink-0 flex-wrap gap-1 ${fx(reduced, 'c9-in')}`}>
        {hasText
          ? ACTIONS.map(a => (
            <button key={a.label} type="button" aria-pressed={intent === a.label} className={chipCls(intent === a.label)}
              onClick={() => { setIntent(cur => (cur === a.label ? null : a.label)); focus() }}>
              <Ico d={P.spark} className="size-2.5" />{a.label}
            </button>
          ))
          : STARTERS.map(s => (
            <button key={s.label} type="button" className={chipCls(false)} onClick={() => { setText(s.text); setIntent(null); focus() }}>
              <Ico d={P.plus} className="size-2.5" />{s.label}
            </button>
          ))}
      </div>

      <div className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card pr-1 pl-1.5 shadow-sm focus-within:ring-2 focus-within:ring-ring">
        {intent && (
          <span className={`inline-flex h-5 shrink-0 items-center gap-0.5 rounded-md bg-primary/12 pr-0.5 pl-1.5 text-[11px] font-medium text-primary ${fx(reduced, 'c9-in')}`}>
            <Ico d={P.spark} className="size-2.5" />{intent}
            <button type="button" aria-label={`移除意图 ${intent}`} onClick={() => { setIntent(null); focus() }}
              className="inline-flex size-4 items-center justify-center rounded hover:bg-primary/15">
              <Ico d={P.x} className="size-2.5" />
            </button>
          </span>
        )}
        <input ref={inputRef} value={text} onChange={e => setText(e.target.value)} onKeyDown={onKey} aria-label="提示词输入"
          placeholder={intent ? '补充要改写的内容…' : '问点什么，或点上方芯片…'}
          className="h-full min-w-0 flex-1 bg-transparent text-[12px] text-foreground outline-none placeholder:text-muted-foreground" />
        <button type="button" aria-label="发送" disabled={!hasText} onClick={send}
          className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition-opacity disabled:opacity-35">
          <Ico d={P.up} />
        </button>
      </div>
    </Stage>
  )
}

/* ───────────────────────── 2. 流式响应与思考态 ───────────────────────── */

const QUESTION = '为什么天空是蓝色的？'
const ANSWER = '天空呈蓝色主要源于瑞利散射：阳光穿过大气时，波长越短的光被气体分子散射得越强，蓝光的散射强度约为红光的 5 倍，于是从四面八方进入眼睛的散射光以蓝色为主。日落时光程变长，蓝光沿途被散射殆尽，天空便呈橙红色。'
const REASON = ['识别问题：天空颜色 → 大气光学', '回忆：散射强度 ∝ 1/λ⁴（瑞利）', '组织答案：原理 → 数量级 → 日落反例']
const THINK_MS = 1800
type SPhase = 'idle' | 'thinking' | 'streaming' | 'done' | 'stopped'

function StreamingThinking({ reduced }: DemoProps) {
  const timers = useTimers()
  const [phase, setPhase] = useState<SPhase>('idle')
  const [ms, setMs] = useState(0)
  const [n, setN] = useState(0)
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // 流式输出时让答案框内部滚到底（仅滚动舞台内元素）
  useEffect(() => { const el = boxRef.current; if (el) el.scrollTop = el.scrollHeight }, [n, open])

  const ask = () => {
    timers.clearAll()
    setPhase('thinking'); setMs(0); setN(0)
    const t0 = performance.now()
    const tick = timers.every(100, () => {
      const e = Math.min(THINK_MS, performance.now() - t0)
      setMs(e)
      if (e < THINK_MS) return
      timers.stop(tick)
      setPhase('streaming')
      let i = 0
      const step = reduced ? 18 : 1
      const iv = timers.every(reduced ? 240 : 32, () => {
        i = Math.min(ANSWER.length, i + step)
        setN(i)
        if (i >= ANSWER.length) { timers.stop(iv); setPhase('done') }
      })
    })
  }
  const stop = () => { timers.clearAll(); setPhase('stopped') }

  const busy = phase === 'thinking' || phase === 'streaming'
  const shownSteps = phase === 'thinking' ? Math.min(REASON.length, 1 + Math.floor(ms / 600)) : REASON.length

  return (
    <Stage>
      <Tip>点「提问」看思考 → 流式输出，可随时停止</Tip>
      <div className="ml-auto max-w-[85%] shrink-0 rounded-lg bg-primary px-2 py-0.5 text-[11px] leading-4 text-primary-foreground">{QUESTION}</div>

      {phase === 'idle' ? (
        <p className="m-auto text-center text-[11px] text-muted-foreground">尚未提问</p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1">
          <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
            className="-ml-1 inline-flex h-5 shrink-0 items-center gap-1 self-start rounded-md px-1 text-[11px] text-muted-foreground hover:bg-accent">
            <Ico d={P.chevron} className={`size-3 transition-transform ${open ? 'rotate-90' : ''}`} />
            {phase === 'thinking'
              ? <><span className={fx(reduced, 'c9-shimmer')}>思考中</span><span className="tabular-nums" style={{ fontFamily: 'var(--typo-mono)' }}>{(ms / 1000).toFixed(1)}s</span></>
              : <span>已思考 <span className="tabular-nums" style={{ fontFamily: 'var(--typo-mono)' }}>{(ms / 1000).toFixed(1)}s</span> · 推理摘要</span>}
          </button>
          {open && (
            <ol className="shrink-0 space-y-0.5 border-l-2 border-border pl-2 text-[10.5px] leading-4 text-muted-foreground">
              {REASON.slice(0, shownSteps).map((s, i) => <li key={s} className={fx(reduced, 'c9-in')}>{i + 1}. {s}</li>)}
            </ol>
          )}
          <div ref={boxRef} aria-busy={busy} className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md bg-muted/60 px-2 py-1 text-[12px] leading-5">
            {phase === 'thinking' && <Dots reduced={reduced} label="正在思考" />}
            {ANSWER.slice(0, n)}
            {phase === 'streaming' && !reduced && <span className="c9-caret" aria-hidden />}
            {phase === 'stopped' && <span className="ml-1 rounded bg-warning/20 px-1 text-[10.5px] text-foreground">已停止 · 保留 {n} 字</span>}
          </div>
        </div>
      )}

      <div className="flex shrink-0 items-center gap-1.5">
        {busy
          ? <Btn onClick={stop} label="停止生成"><svg viewBox="0 0 16 16" className="size-2.5" aria-hidden><rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor" /></svg>停止生成</Btn>
          : <Btn tone="primary" onClick={ask}>{phase === 'idle' ? '提问' : '重新生成'}</Btn>}
        <span className="ml-auto text-[10.5px] text-muted-foreground tabular-nums">
          {phase === 'streaming' ? `流式 ${n}/${ANSWER.length}` : phase === 'done' ? '生成完成' : ''}
        </span>
      </div>
    </Stage>
  )
}

/* ───────────────────────── 3. 人机审批卡 ───────────────────────── */

const H_FILES = ['plans/pro.json', 'checkout/price.ts', 'emails/notice.md']
type HPhase = 'pending' | 'editing' | 'running' | 'done' | 'rejected'

function HitlApproval({ reduced }: DemoProps) {
  const timers = useTimers()
  const [phase, setPhase] = useState<HPhase>('pending')
  const [price, setPrice] = useState('129')
  const [draft, setDraft] = useState('129')
  const [k, setK] = useState(0)
  const draftOk = /^\d{1,4}$/.test(draft) && Number(draft) > 0

  const approve = () => {
    timers.clearAll(); setPhase('running'); setK(0)
    const gap = reduced ? 300 : 480
    H_FILES.forEach((_, i) => timers.after(gap * (i + 1), () => setK(i + 1)))
    timers.after(gap * H_FILES.length + 200, () => setPhase('done'))
  }
  const save = () => { if (!draftOk) return; setPrice(String(Number(draft))); setPhase('pending') }
  const onKey = (e: RKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); save() }
    else if (e.key === 'Escape') { e.preventDefault(); setDraft(price); setPhase('pending') }
  }
  const reset = () => { timers.clearAll(); setK(0); setPhase('pending') }

  return (
    <Stage>
      <Tip>审阅 diff 后批准、编辑或拒绝</Tip>
      <div className={`flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden rounded-lg border border-border bg-card p-2 shadow-sm transition-opacity ${phase === 'rejected' ? 'opacity-70' : ''}`}>
        <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
          <Ico d={P.spark} className="size-3 text-brand" />
          <span className="font-medium">Agent 拟执行</span>
          <span className="ml-auto inline-flex h-4 items-center gap-1 rounded-full bg-warning/20 px-1.5 text-[10px] text-foreground">
            <span className="size-1.5 rounded-full bg-warning" />中风险 · 需审批
          </span>
        </div>
        <p className={`shrink-0 truncate text-[12px] leading-4 font-medium ${phase === 'rejected' ? 'line-through' : ''}`}>
          Pro 套餐月费 ¥99 → ¥{phase === 'editing' ? (draftOk ? Number(draft) : '?') : price}
        </p>
        {/* 执行阶段用文件进度替换 diff，保证卡片高度不溢出 */}
        {phase !== 'running' && phase !== 'done' && (
        <div className="shrink-0 overflow-hidden rounded-md bg-surface-sunken text-[11px] leading-[18px]" style={{ fontFamily: 'var(--typo-mono)' }}>
          <div className="truncate bg-destructive/12 px-1.5"><span className="text-destructive">−</span> "price": 99,</div>
          <div className="flex items-center bg-success/12 px-1.5">
            <span className="text-success">+</span>&nbsp;"price":&nbsp;
            {phase === 'editing'
              ? <input value={draft} autoFocus inputMode="numeric" aria-label="新价格" onKeyDown={onKey}
                onChange={e => setDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                className={`h-4 w-12 rounded-sm border bg-card px-1 text-[11px] text-foreground outline-none focus:ring-1 focus:ring-ring ${draftOk ? 'border-border' : 'border-destructive'}`} />
              : <span>{price}</span>},
          </div>
        </div>
        )}

        {(phase === 'pending' || phase === 'editing') && (
          <p className="shrink-0 truncate text-[10.5px] text-muted-foreground">影响 3 个文件 · 约 1.2k 订阅者 · 可回滚</p>
        )}
        {(phase === 'running' || phase === 'done') && (
          <ul className="flex min-h-0 shrink-0 flex-wrap gap-1" aria-live="polite">
            {H_FILES.map((f, i) => (
              <li key={f} className={`inline-flex h-[18px] items-center gap-1 rounded-full px-1.5 text-[10px] ${i < k ? 'bg-success/15 text-foreground' : 'bg-muted text-muted-foreground'}`} style={{ fontFamily: 'var(--typo-mono)' }}>
                {i < k ? <Ico d={P.check} className="size-2.5 text-success" /> : i === k ? <Spinner reduced={reduced} className="size-2.5" /> : <Ico d={P.file} className="size-2.5" />}{f}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex shrink-0 items-center gap-1">
          {phase === 'pending' && <>
            <Btn tone="danger" onClick={() => { timers.clearAll(); setPhase('rejected') }}><Ico d={P.x} className="size-2.5" />拒绝</Btn>
            <Btn onClick={() => { setDraft(price); setPhase('editing') }}>编辑</Btn>
            <Btn tone="primary" className="ml-auto" onClick={approve}><Ico d={P.check} className="size-2.5" />批准并执行</Btn>
          </>}
          {phase === 'editing' && <>
            <Btn tone="ghost" onClick={() => { setDraft(price); setPhase('pending') }}>取消</Btn>
            <Btn tone="primary" className="ml-auto" disabled={!draftOk} onClick={save}>保存修改</Btn>
          </>}
          {phase === 'running' && <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Spinner reduced={reduced} />执行中 {k}/{H_FILES.length}</span>}
          {phase === 'done' && <>
            <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] text-foreground"><Ico d={P.check} className="size-3 text-success" />已执行，价格已改为 ¥{price}</span>
            <Btn tone="ghost" className="ml-auto" onClick={reset}>再审一次</Btn>
          </>}
          {phase === 'rejected' && <>
            <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] text-muted-foreground"><Ico d={P.x} className="size-3 text-destructive" />已拒绝，未做任何更改</span>
            <Btn tone="ghost" className="ml-auto" onClick={reset}>重新审阅</Btn>
          </>}
        </div>
      </div>
    </Stage>
  )
}

/* ───────────────────────── 4. 工具调用芯片与可见计划 ───────────────────────── */

const PLAN = [
  { label: '检索 3 月东京航班', tool: 'flights.search', ms: 800 },
  { label: '对比票价与行李额', tool: 'compare', ms: 600 },
  { label: '核对日历空档', tool: 'calendar.read', ms: 700 },
  { label: '起草行程邮件', tool: 'mail.draft', ms: 700 }
]
type StepState = 'todo' | 'run' | 'ok' | 'fail'
const FAIL_AT = 2

function ToolChipsPlan({ reduced }: DemoProps) {
  const timers = useTimers()
  const [st, setSt] = useState<StepState[]>(() => PLAN.map(() => 'todo'))
  const [dur, setDur] = useState<(number | null)[]>(() => PLAN.map(() => null))
  const [failOn, setFailOn] = useState(true)
  const [running, setRunning] = useState(false)
  // 运行途中切换“模拟失败”也能生效：定时器回调读 ref（在 effect 中同步，避免渲染期写 ref）
  const failRef = useRef(failOn)
  useEffect(() => { failRef.current = failOn }, [failOn])

  const setAt = (i: number, s: StepState, d: number | null) => {
    setSt(a => a.map((v, j) => (j === i ? s : v)))
    setDur(a => a.map((v, j) => (j === i ? d : v)))
  }
  const runFrom = (i: number, canFail: boolean) => {
    if (i >= PLAN.length) { setRunning(false); return }
    setAt(i, 'run', null)
    const t0 = performance.now()
    timers.after(PLAN[i].ms, () => {
      const d = performance.now() - t0
      if (canFail && failRef.current && i === FAIL_AT) { setAt(i, 'fail', d); setRunning(false); return }
      setAt(i, 'ok', d)
      runFrom(i + 1, canFail)
    })
  }
  const start = () => {
    timers.clearAll()
    setSt(PLAN.map(() => 'todo')); setDur(PLAN.map(() => null)); setRunning(true)
    runFrom(0, true)
  }
  const retry = (i: number) => { setRunning(true); runFrom(i, false) }

  const ok = st.filter(s => s === 'ok').length
  const chipCls: Record<StepState, string> = {
    todo: 'border-border text-muted-foreground opacity-60',
    run: 'border-primary/40 bg-primary/10 text-primary',
    ok: 'border-success/35 bg-success/12 text-foreground',
    fail: 'border-destructive/45 bg-destructive/12 text-destructive'
  }

  return (
    <Stage>
      <Tip>执行计划，观察工具调用与失败重试</Tip>
      <div className="flex shrink-0 items-center gap-2 text-[11px]">
        <span className="font-medium">可见计划</span>
        <span className="text-muted-foreground tabular-nums">{ok}/{PLAN.length}</span>
        <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
          <span className="block h-full origin-left rounded-full bg-primary transition-transform duration-300" style={{ transform: `scaleX(${ok / PLAN.length})` }} />
        </span>
      </div>
      <ol className="flex min-h-0 flex-1 flex-col justify-center gap-1 overflow-hidden">
        {PLAN.map((p, i) => {
          const s = st[i]
          return (
            <li key={p.tool} className="flex h-6 min-w-0 items-center gap-1.5 text-[11px]">
              <span className={`inline-flex size-4 shrink-0 items-center justify-center rounded-full ${s === 'ok' ? 'bg-success text-success-foreground' : s === 'fail' ? 'bg-destructive text-destructive-foreground' : s === 'run' ? 'text-primary' : 'border border-border text-muted-foreground'}`}>
                {s === 'ok' ? <Ico d={P.check} className="size-2.5" /> : s === 'fail' ? <Ico d={P.x} className="size-2.5" /> : s === 'run' ? <Spinner reduced={reduced} className="size-3.5" /> : <span className="text-[9px]">{i + 1}</span>}
              </span>
              <span className={`min-w-0 flex-1 truncate ${s === 'todo' ? 'text-muted-foreground' : 'text-foreground'}`}>{p.label}</span>
              <span className={`inline-flex h-[18px] shrink-0 items-center gap-1 rounded-full border px-1.5 text-[10px] ${chipCls[s]}`} style={{ fontFamily: 'var(--typo-mono)' }}>
                {p.tool}
                {s === 'ok' && dur[i] !== null && <span className="text-muted-foreground">{((dur[i] ?? 0) / 1000).toFixed(1)}s</span>}
                {s === 'fail' && <span>503</span>}
              </span>
              {s === 'fail' && !running && (
                <button type="button" onClick={() => retry(i)} aria-label={`重试 ${p.label}`}
                  className="inline-flex h-[18px] shrink-0 items-center gap-0.5 rounded-md bg-primary px-1 text-[10px] text-primary-foreground">
                  <Ico d={P.retry} className="size-2.5" />重试
                </button>
              )}
            </li>
          )
        })}
      </ol>
      <div className="flex shrink-0 items-center gap-1.5">
        <Btn tone="primary" disabled={running} onClick={start}>{running ? '运行中…' : ok === PLAN.length ? '再跑一次' : '执行计划'}</Btn>
        <Btn tone="ghost" pressed={failOn} onClick={() => setFailOn(f => !f)} label="模拟工具失败">
          <span className={`inline-flex h-3 w-5 items-center rounded-full p-px transition-colors ${failOn ? 'bg-destructive' : 'bg-muted'}`}>
            <span className={`size-2.5 rounded-full bg-card shadow-sm transition-transform ${failOn ? 'translate-x-2' : ''}`} />
          </span>
          模拟失败
        </Btn>
      </div>
    </Stage>
  )
}

/* ───────────────────────── 5. 内联来源与不确定性标注 ───────────────────────── */

type Seg = { text: string; src: number[]; low?: string }
const SEGS: Seg[] = [
  { text: '埃菲尔铁塔于 1889 年建成', src: [1] },
  { text: '，原始高度约 300 米', src: [2] },
  { text: '；每年约接待 700 万游客', src: [3], low: '仅 1 个来源且为 2019 年数据，近年客流波动较大，建议核对最新统计。' },
  { text: '，夏季因热膨胀会“长高”约 15 厘米', src: [1, 2] },
  { text: '。', src: [] }
]
const SOURCES: Record<number, { title: string; site: string; quote: string }> = {
  1: { title: '铁塔官方 · 历史与数据', site: 'toureiffel.paris', quote: '为 1889 年世界博览会而建造……' },
  2: { title: '维基百科 · 埃菲尔铁塔', site: 'zh.wikipedia.org', quote: '建成时高 300 米，为当时世界最高建筑。' },
  3: { title: '巴黎旅游统计年报 2019', site: 'parisinfo.com', quote: '年接待游客约 620–700 万人次。' }
}
type Active = { kind: 'src'; id: number } | { kind: 'low'; text: string }

function InlineCitations({ reduced }: DemoProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const tipId = useId()
  const [active, setActive] = useState<Active | null>(null)
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; w: number; maxH: number }>({ left: 8, top: 40, w: 200, maxH: 160 })
  const [showLow, setShowLow] = useState(true)

  const show = (a: Active) => (e: SyntheticEvent<HTMLElement>) => {
    const root = rootRef.current
    if (!root) return
    const r = root.getBoundingClientRect()
    const b = e.currentTarget.getBoundingClientRect()
    const w = Math.min(220, r.width - 16)
    const left = clamp(b.left - r.left + b.width / 2 - w / 2, 8, r.width - w - 8)
    // 哪侧空间大就放哪侧，并以剩余空间限高，保证来源卡片始终在舞台内
    const spaceBelow = r.bottom - b.bottom - 8
    const spaceAbove = b.top - r.top - 8
    const below = spaceBelow >= spaceAbove
    setPos(below
      ? { left, top: b.bottom - r.top + 4, w, maxH: Math.max(48, spaceBelow - 4) }
      : { left, bottom: r.bottom - b.top + 4, w, maxH: Math.max(48, spaceAbove - 4) })
    setActive(a)
  }
  const hide = () => setActive(null)
  const isSrc = (id: number) => active?.kind === 'src' && active.id === id

  // 注意：用渲染函数而非内部组件，避免每次渲染重挂载导致焦点丢失
  const sup = (id: number, key: string) => (
    <button key={key} type="button" aria-label={`来源 ${id}：${SOURCES[id].title}`} aria-describedby={isSrc(id) ? tipId : undefined}
      onPointerEnter={e => { if (e.pointerType === 'mouse') show({ kind: 'src', id })(e) }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') hide() }}
      onFocus={show({ kind: 'src', id })} onBlur={hide} onClick={show({ kind: 'src', id })}
      className={`mx-px inline-flex h-3.5 min-w-3.5 items-center justify-center rounded px-0.5 align-super text-[9px] leading-none font-semibold transition-colors ${isSrc(id) ? 'bg-primary text-primary-foreground' : 'bg-primary/12 text-primary hover:bg-primary hover:text-primary-foreground'}`}>
      {id}
    </button>
  )

  return (
    <div ref={rootRef} className="absolute inset-0">
      <Stage>
        <Tip>悬停上标看来源，悬停虚线看置信度</Tip>
        <p className="min-h-0 flex-1 overflow-hidden text-[13px] leading-6" style={{ fontFamily: 'var(--typo-body)' }}>
          {SEGS.map((s, i) => {
            const hit = active?.kind === 'src' && s.src.includes(active.id)
            const low = s.low && showLow
            return (
              <span key={i}>
                {low
                  ? <span tabIndex={0} role="button" aria-describedby={active?.kind === 'low' ? tipId : undefined}
                    onPointerEnter={show({ kind: 'low', text: s.low ?? '' })} onPointerLeave={hide} onFocus={show({ kind: 'low', text: s.low ?? '' })} onBlur={hide} onClick={show({ kind: 'low', text: s.low ?? '' })}
                    className={`c9-unsure cursor-help rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${active?.kind === 'low' ? 'bg-warning/20' : hit ? 'bg-primary/12' : ''}`}>{s.text}</span>
                  : <span className={`rounded-sm transition-colors ${hit ? 'bg-primary/12' : ''}`}>{s.text}</span>}
                {s.src.map(id => sup(id, `s${i}-${id}`))}
              </span>
            )
          })}
        </p>
        <div className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
          来源
          {[1, 2, 3].map(id => sup(id, `f${id}`))}
          <Btn tone="ghost" className="ml-auto" pressed={showLow} onClick={() => setShowLow(v => !v)}>
            <span className="inline-block w-3 border-b-2 border-dotted border-warning" />不确定性{showLow ? '：开' : '：关'}
          </Btn>
        </div>
      </Stage>

      {active && (
        <div id={tipId} role="tooltip"
          className={`pointer-events-none absolute z-20 overflow-hidden rounded-lg border border-border bg-popover p-2 text-[11px] leading-4 text-popover-foreground shadow-lg ${fx(reduced, 'c9-in')}`}
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.w, maxHeight: pos.maxH }}>
          {active.kind === 'src' ? (
            <>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex size-4 shrink-0 items-center justify-center rounded bg-primary text-[9px] font-semibold text-primary-foreground">{active.id}</span>
                <span className="truncate font-medium">{SOURCES[active.id].title}</span>
              </div>
              <div className="mt-0.5 truncate text-[10px] text-muted-foreground" style={{ fontFamily: 'var(--typo-mono)' }}>{SOURCES[active.id].site}</div>
              <p className="mt-1 border-l-2 border-primary/40 pl-1.5 text-muted-foreground">{SOURCES[active.id].quote}</p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 font-medium">
                <Ico d={P.warn} className="size-3 text-warning" />低置信度 · 42%
              </div>
              <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full w-[42%] rounded-full bg-warning" /></span>
              <p className="mt-1 text-muted-foreground">{active.text}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/* ───────────────────────── 6. AI 一键撤销 ───────────────────────── */

const R_BEFORE = ['IMG_2041.jpg', '截图 2024-05-01.png', '新建文档 (3).docx', 'final_v2_最终版.pdf']
const R_AFTER = ['旅行-东京塔-0501.jpg', '设计稿-首页-v1.png', '会议纪要-周一.docx', '合同-终版-已签.pdf']

function RecoverableAgency({ reduced }: DemoProps) {
  const timers = useTimers()
  const [applied, setApplied] = useState<boolean[]>(() => R_BEFORE.map(() => false))
  const [phase, setPhase] = useState<'idle' | 'running' | 'review'>('idle')
  const [note, setNote] = useState('')
  const count = applied.filter(Boolean).length

  const apply = () => {
    timers.clearAll(); setPhase('running'); setNote('')
    if (reduced) { setApplied(R_BEFORE.map(() => true)); setPhase('review'); return }
    R_BEFORE.forEach((_, i) => timers.after(180 * (i + 1), () => setApplied(a => a.map((v, j) => (j === i ? true : v)))))
    timers.after(180 * R_BEFORE.length + 60, () => setPhase('review'))
  }
  const restore = (i: number) => { setApplied(a => a.map((v, j) => (j === i ? false : v))); setNote(`已还原「${R_BEFORE[i]}」`) }
  const undoAll = () => { timers.clearAll(); setApplied(R_BEFORE.map(() => false)); setPhase('review'); setNote('已撤销全部 AI 修改') }
  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && count > 0) { e.preventDefault(); undoAll() }
  }

  return (
    <Stage onKeyDown={onKey} label="AI 批量修改，可撤销">
      <Tip>AI 改完后逐项「还原」或 ⌘/Ctrl+Z 全撤销</Tip>
      <div className="flex h-6 shrink-0 items-center gap-1.5">
        {phase === 'idle'
          ? <Btn tone="primary" onClick={apply}><Ico d={P.spark} className="size-2.5" />AI 整理命名</Btn>
          : <>
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground" aria-live="polite">
              {phase === 'running' ? 'AI 正在重命名…' : note || `AI 修改了 ${count} 项`}
            </span>
            {count > 0
              ? <Btn onClick={undoAll}><Ico d={P.undo} className="size-2.5" />撤销全部</Btn>
              : <Btn tone="primary" onClick={apply}><Ico d={P.spark} className="size-2.5" />重新应用</Btn>}
          </>}
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
        {R_BEFORE.map((old, i) => {
          const on = applied[i]
          return (
            <li key={`${i}-${on ? 'a' : 'b'}`}
              className={`flex h-7 min-w-0 shrink-0 items-center gap-1.5 rounded-md border px-1.5 text-[11px] transition-colors ${on ? `border-primary/25 bg-primary/8 ${fx(reduced, 'c9-flash')}` : 'border-transparent bg-muted/50'}`}>
              <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-primary-foreground" style={{ background: `var(--chart-${i + 1})` }}>
                <Ico d={P.file} className="size-2.5" />
              </span>
              <span className="min-w-0 flex-1 truncate" style={{ fontFamily: 'var(--typo-mono)' }}>
                {on ? <>
                  <span className="text-foreground">{R_AFTER[i]}</span>
                  <span className="ml-1.5 text-[10px] text-muted-foreground line-through">{old}</span>
                </> : <span className="text-muted-foreground">{old}</span>}
              </span>
              {on && <>
                <span className="shrink-0 rounded bg-brand/15 px-1 text-[9px] font-semibold text-brand">AI</span>
                <button type="button" onClick={() => restore(i)} aria-label={`还原 ${old}`}
                  className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded px-1 text-[10px] text-muted-foreground hover:bg-accent hover:text-foreground">
                  <Ico d={P.undo} className="size-2.5" />还原
                </button>
              </>}
            </li>
          )
        })}
      </ul>
    </Stage>
  )
}

/* ───────────────────────── 7. 记忆边界指示器 ───────────────────────── */

const SAYINGS = [
  { say: '我偏好深色主题', mem: '偏好深色主题' },
  { say: '我在 UTC+8 时区', mem: '时区 UTC+8' }
]
type Mem = { id: number; text: string; fresh?: boolean }

function MemoryBoundary({ reduced }: DemoProps) {
  const timers = useTimers()
  const nextId = useRef(3)
  const [temp, setTemp] = useState(false)
  const [mems, setMems] = useState<Mem[]>([{ id: 1, text: '回答用简体中文' }, { id: 2, text: '常用 TypeScript' }])
  const [note, setNote] = useState<{ text: string; warn: boolean } | null>(null)
  const next = SAYINGS.find(s => !mems.some(m => m.text === s.mem)) ?? null
  const listRef = useRef<HTMLUListElement>(null)
  // 新增记忆后把列表滚到底（仅滚动舞台内列表）
  const last = mems[mems.length - 1]
  useEffect(() => { const el = listRef.current; if (el && last?.fresh) el.scrollTop = el.scrollHeight }, [last])

  const flash = (text: string, warn = false) => {
    timers.clearAll(); setNote({ text, warn })
    timers.after(2200, () => setNote(null))
  }
  const say = () => {
    if (!next) return
    if (temp) { flash('临时对话：这句话不会被记住', true); return }
    const id = nextId.current++
    setMems(m => [...m.map(x => ({ ...x, fresh: false })), { id, text: next.mem, fresh: true }])
    flash(`已记住「${next.mem}」`)
  }
  const forget = (m: Mem) => { setMems(list => list.filter(x => x.id !== m.id)); flash(`已遗忘「${m.text}」`) }

  return (
    <Stage>
      <Tip>切换临时对话，删除或新增记忆</Tip>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className={`inline-flex h-6 min-w-0 items-center gap-1 truncate rounded-full border px-2 text-[11px] transition-colors ${temp ? 'border-dashed border-muted-foreground/60 text-muted-foreground' : 'border-brand/35 bg-brand/10 text-foreground'}`}>
          {temp
            ? <><Ico d={P.lock} className="size-3" />临时对话 · 不读写记忆</>
            : <><span className="size-1.5 shrink-0 rounded-full bg-brand" />记忆已开启 · {mems.length} 条</>}
        </span>
        <button type="button" role="switch" aria-checked={temp} onClick={() => setTemp(t => !t)}
          className="ml-auto inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground">
          临时
          <span className={`inline-flex h-3.5 w-6 items-center rounded-full p-px transition-colors ${temp ? 'bg-primary' : 'bg-muted'}`}>
            <span className={`size-3 rounded-full bg-card shadow-sm transition-transform ${temp ? 'translate-x-2.5' : ''}`} />
          </span>
        </button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[3fr_2fr] grid-rows-[minmax(0,1fr)] gap-1.5 overflow-hidden">
        <section className="flex min-h-0 min-w-0 flex-col gap-0.5">
          <h4 className="shrink-0 text-[10px] font-medium text-muted-foreground">{temp ? '会记住（本次暂停）' : '会记住'}</h4>
          <ul ref={listRef} className={`flex min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain transition-opacity ${temp ? 'opacity-45' : ''}`}>
            {mems.length === 0 && <li className="text-[10.5px] text-muted-foreground">没有记忆条目</li>}
            {mems.map(m => (
              <li key={m.id} className={`flex h-[18px] min-w-0 shrink-0 items-center gap-1 rounded-md bg-muted/70 pr-0.5 pl-1.5 text-[11px] ${m.fresh ? `ring-1 ring-brand/50 ${fx(reduced, 'c9-in')}` : ''}`}>
                <Ico d={P.brain} className="size-2.5 text-brand" />
                <span className="min-w-0 flex-1 truncate">{m.text}</span>
                <button type="button" onClick={() => forget(m)} aria-label={`删除记忆 ${m.text}`}
                  className="inline-flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-destructive/15 hover:text-destructive">
                  <Ico d={P.x} className="size-2.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="flex min-h-0 min-w-0 flex-col gap-0.5">
          <h4 className="shrink-0 text-[10px] font-medium text-muted-foreground">不会记住</h4>
          <ul className="flex min-h-0 flex-col gap-0.5 overflow-hidden">
            {[...(temp ? ['本次全部内容'] : []), '上传的文件', '密码与密钥'].map(t => (
              <li key={t} className="flex h-[18px] min-w-0 shrink-0 items-center gap-1 rounded-md border border-dashed border-border px-1.5 text-[10.5px] text-muted-foreground">
                <Ico d={P.lock} className="size-2.5" /><span className="truncate">{t}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Btn tone="primary" onClick={say} disabled={!next}>{next ? `说：${next.say}` : '没有新偏好'}</Btn>
        {note && (
          <span role="status" className={`min-w-0 truncate text-[10.5px] ${note.warn ? 'text-foreground' : 'text-muted-foreground'} ${fx(reduced, 'c9-in')}`}>
            {note.warn && <span className="mr-1 inline-block size-1.5 rounded-full bg-warning align-middle" />}{note.text}
          </span>
        )}
      </div>
    </Stage>
  )
}

/* ───────────────────────── 8. 优雅降级 ───────────────────────── */

type FMode = 'ok' | 'timeout' | 'error'
const F_MODES: { id: FMode; label: string }[] = [{ id: 'ok', label: '正常' }, { id: 'timeout', label: '超时' }, { id: 'error', label: '失败' }]
const F_TIMEOUT = 2500
const F_ANSWER = '要点：① 7 天无理由退货 ② 质量问题 30 天内可换 ③ 原路退款，1–3 天到账'

function GracefulFallback({ reduced }: DemoProps) {
  const timers = useTimers()
  const [text, setText] = useState('帮我总结这份退款政策的要点')
  const [mode, setMode] = useState<FMode>('timeout')
  const [phase, setPhase] = useState<'idle' | 'loading' | 'ok' | 'fallback'>('idle')
  const [ms, setMs] = useState(0)
  const [reason, setReason] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [manual, setManual] = useState(false)

  const send = () => {
    if (!text.trim() || phase === 'loading') return
    timers.clearAll()
    setPhase('loading'); setMs(0); setManual(false); setAttempt(a => a + 1)
    const t0 = performance.now()
    const iv = timers.every(100, () => setMs(Math.min(F_TIMEOUT, performance.now() - t0)))
    const end = (next: 'ok' | 'fallback', why = '') => { timers.stop(iv); setReason(why); setPhase(next) }
    if (mode === 'ok') timers.after(900, () => end('ok'))
    else if (mode === 'timeout') timers.after(F_TIMEOUT, () => end('fallback', `响应超时（${F_TIMEOUT / 1000}s）`))
    else timers.after(700, () => end('fallback', '模型服务 503'))
  }
  const onKey = (e: RKeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); send() } }

  return (
    <Stage>
      <Tip>选故障类型后发送，看降级与重试</Tip>
      <div className="flex shrink-0 items-center gap-1.5">
        <div role="radiogroup" aria-label="模拟模型状态" className="inline-flex h-6 shrink-0 rounded-md bg-muted p-0.5">
          {F_MODES.map(m => (
            <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)}
              className={`rounded px-2 text-[11px] transition-colors ${mode === m.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
              {m.label}
            </button>
          ))}
        </div>
        {attempt > 0 && <span className="ml-auto truncate text-[10.5px] text-muted-foreground tabular-nums">第 {attempt} 次请求</span>}
      </div>

      <div className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card pr-1 pl-2 shadow-sm focus-within:ring-2 focus-within:ring-ring">
        <input value={text} onChange={e => setText(e.target.value)} onKeyDown={onKey} disabled={phase === 'loading'} aria-label="用户输入"
          className="h-full min-w-0 flex-1 bg-transparent text-[12px] text-foreground outline-none disabled:opacity-60" />
        <Btn tone="primary" onClick={send} disabled={phase === 'loading' || !text.trim()}>发送</Btn>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden" aria-live="polite">
        {phase === 'idle' && <p className="m-auto text-center text-[11px] text-muted-foreground">默认模拟「超时」，点发送试试</p>}
        {phase === 'loading' && (
          <div className="flex flex-col gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
              <Spinner reduced={reduced} />等待模型 {(ms / 1000).toFixed(1)}s / {F_TIMEOUT / 1000}s
            </span>
            <span className="h-1 overflow-hidden rounded-full bg-muted">
              <span className="block h-full origin-left rounded-full bg-primary" style={{ transform: `scaleX(${ms / F_TIMEOUT})` }} />
            </span>
          </div>
        )}
        {phase === 'ok' && (
          <div className={`min-h-0 overflow-y-auto overscroll-contain rounded-md bg-muted/70 px-2 py-1 text-[11px] leading-4 ${fx(reduced, 'c9-in')}`}>
            <span className="mb-0.5 flex items-center gap-1 text-[10px] text-muted-foreground"><span className="size-1.5 rounded-full bg-success" />模型实时回答</span>
            {F_ANSWER}
          </div>
        )}
        {phase === 'fallback' && <>
          <div className={`flex shrink-0 items-center gap-1 truncate rounded-md border border-warning/45 bg-warning/15 px-1.5 py-0.5 text-[10.5px] text-foreground ${fx(reduced, 'c9-in')}`}>
            <Ico d={P.warn} className="size-3 text-warning" />{reason} · 已降级，输入已保留
          </div>
          {manual ? (
            <ul className="min-h-0 flex-1 space-y-0.5 overflow-hidden text-[11px] leading-4">
              <li className="text-muted-foreground">手动路径：</li>
              <li>→ 打开《退款政策》原文第 3 节</li>
              <li>→ 转人工客服（自动附上你的输入）</li>
            </ul>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md border border-dashed border-border bg-muted/50 px-2 py-1 text-[11px] leading-4">
              <span className="mr-1 rounded bg-info/15 px-1 text-[9.5px] text-foreground">缓存 · 2 小时前</span>
              {F_ANSWER}
            </div>
          )}
          <div className="flex shrink-0 items-center gap-1">
            <Btn tone="primary" onClick={send}><Ico d={P.retry} className="size-2.5" />重试</Btn>
            <Btn pressed={manual} onClick={() => setManual(v => !v)}>{manual ? '看缓存答案' : '手动处理'}</Btn>
          </div>
        </>}
      </div>
    </Stage>
  )
}

/* ───────────────────────── 注册表 ───────────────────────── */

export const DEMOS_CAT9: DemoMap = {
  'prompt-bar': PromptBar,
  'streaming-thinking': StreamingThinking,
  'hitl-approval': HitlApproval,
  'tool-chips-plan': ToolChipsPlan,
  'inline-citations': InlineCitations,
  'recoverable-agency': RecoverableAgency,
  'memory-boundary': MemoryBoundary,
  'graceful-fallback': GracefulFallback
}
