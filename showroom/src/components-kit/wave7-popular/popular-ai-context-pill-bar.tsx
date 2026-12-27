import { useEffect, useId, useReducer, useRef, useState } from 'react'
import { CodeXml, FileText, Globe, Plus, X, type LucideIcon } from 'lucide-react'
import './popular-ai-context-pill-bar.css'

export type RefKind = 'file' | 'web' | 'code'
export type ContextRef = { id: string; kind: RefKind; name: string; tokens: number; preview: string }

export const KINDS: { id: RefKind; label: string; Icon: LucideIcon; tone: string }[] = [
  { id: 'file', label: '文件', Icon: FileText, tone: 'bg-chart-1' },
  { id: 'web', label: '网页', Icon: Globe, tone: 'bg-chart-2' },
  { id: 'code', label: '代码', Icon: CodeXml, tone: 'bg-chart-3' }
]
export const LIBRARY: ContextRef[] = [
  { id: 'guide', kind: 'file', name: '云脊两日路书.md', tokens: 8400, preview: '第一天从茶亭上山，14 公里，傍晚在风车草甸扎营。第二天看完日出，沿老茶道下撤。' },
  { id: 'weather', kind: 'web', name: '周末山区天气', tokens: 2600, preview: '周六午后转雷雨，山脊阵风 7 级；周日清晨放晴，能见度好。' },
  { id: 'climb', kind: 'code', name: 'elevation.ts', tokens: 4300, preview: 'export function totalClimb(points: Point[]) { … }' },
  { id: 'track', kind: 'file', name: '云脊北段.gpx', tokens: 5200, preview: '1,204 个轨迹点，累计爬升 860 米，最高点 1,712 米。' },
  { id: 'notice', kind: 'web', name: '护林站公告', tokens: 1900, preview: '鹰嘴峡栈道维修，12 月底前请从东侧绕行，多走 1.4 公里。' },
  { id: 'plan-b', kind: 'code', name: 'rainRoute.ts', tokens: 3800, preview: 'export const rainRoute = pick(routes, { ridge: false })' },
  { id: 'gear', kind: 'file', name: '装备清单.xlsx', tokens: 3100, preview: '34 件，背负 9.6 公斤。雨具和头灯标为必带。' }
]
export const LIMIT = 24000

export type ContextAction = { type: 'add'; kind: RefKind } | { type: 'remove'; id: string }
/** 同类资料里还没引用的第一份；都加过了就是 undefined。 */
export const nextRef = (ids: string[], kind: RefKind) => LIBRARY.find(item => item.kind === kind && !ids.includes(item.id))
export function contextReducer(ids: string[], action: ContextAction): string[] {
  if (action.type === 'remove') return ids.filter(id => id !== action.id)
  const next = nextRef(ids, action.kind)
  return next ? [...ids, next.id] : ids
}

/** end 是该类资料在占比条上的终点（0–1），按类型依次累加，超出上限时停在满格。 */
export function contextUsage(ids: string[]) {
  const picked = LIBRARY.filter(({ id }) => ids.includes(id))
  const total = picked.reduce((sum, { tokens }) => sum + tokens, 0)
  let reached = 0
  const parts = KINDS.map(({ id }) => {
    const tokens = picked.filter(({ kind }) => kind === id).reduce((sum, item) => sum + item.tokens, 0)
    reached += tokens
    return { kind: id, tokens, end: Math.min(1, reached / LIMIT) }
  })
  return { total, percent: Math.round(total / LIMIT * 100), over: total > LIMIT, parts }
}
const number = (value: number) => value.toLocaleString('en-US')

/** 各段都是整条宽度、按终点缩放，长的垫在下面，因此增减时只动 transform。 */
export function TokenMeter({ ids }: { ids: string[] }) {
  const { total, percent, over, parts } = contextUsage(ids)
  return (
    <div className="grid grid-cols-1 gap-2 text-sm">
      <div role="meter" aria-label="上下文占用" aria-valuemin={0} aria-valuemax={LIMIT} aria-valuenow={Math.min(total, LIMIT)} aria-valuetext={`${number(total)}，占上限的 ${percent}%`} className="relative h-3 overflow-hidden rounded-full bg-muted">
        {KINDS.map(({ id, tone }, i) => (
          <span key={id} className={`pcp-part ${tone}`} style={{ transform: `scaleX(${parts[i].end.toFixed(4)})`, zIndex: KINDS.length - i }} />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {KINDS.map(({ id, label, tone }, i) => (
            <li key={id} className="flex items-center gap-2"><span aria-hidden className={`size-2 rounded-full ${tone}`} />{label}<span className="font-numeric tabular-nums">{number(parts[i].tokens)}</span></li>
          ))}
        </ul>
        <p role="status" className={over ? 'font-strong text-destructive' : ''}>
          {over ? `超出 ${number(total - LIMIT)} Token，移除一项再提问` : `${number(total)} / ${number(LIMIT)} Token，占 ${percent}%`}
        </p>
      </div>
    </div>
  )
}

const FOCUS = 'cursor-pointer outline-ring focus-visible:outline-2'

export function PopularAiContextPillBarDemo({ initialIds = ['guide', 'weather', 'climb'] }: { initialIds?: string[] }) {
  const uid = useId()
  const [ids, dispatch] = useReducer(contextReducer, initialIds)
  const [pinned, setPinned] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const focusNext = useRef<string | null>(null)
  const shown = LIBRARY.find(({ id }) => id === (hovered ?? pinned) && ids.includes(id))

  // 移除后焦点交给相邻胶囊；一项都不剩时交给第一个添加按钮
  useEffect(() => {
    if (focusNext.current === null) return
    bar.current!.querySelector<HTMLElement>(`[data-focus="${focusNext.current}"]`)!.focus()
    focusNext.current = null
  }, [ids])

  function remove(id: string) {
    const at = ids.indexOf(id)
    focusNext.current = ids[at + 1] ?? ids[at - 1] ?? 'add'
    setHovered(null)
    if (pinned === id) setPinned(null)
    dispatch({ type: 'remove', id })
  }

  return (
    <section ref={bar} aria-label="提问时引用的资料" className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <p className="font-heading text-lg">把周六的行程改成下雨也能走</p>
      <ul className="flex min-h-touch flex-wrap items-center gap-2">
        {ids.length === 0 && <li className="text-sm text-muted-foreground">还没有引用资料，从下面添加一份，回答会更准。</li>}
        {ids.map(id => {
          const { kind, name, tokens } = LIBRARY.find(item => item.id === id)!
          const { Icon, label } = KINDS.find(item => item.id === kind)!
          return (
            <li
              key={id}
              onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(id) }}
              onPointerLeave={() => setHovered(null)}
              className={`pcp-pill flex max-w-full rounded-full border ${shown?.id === id ? 'border-primary' : 'border-input'} bg-secondary text-sm text-secondary-foreground`}
            >
              <button type="button" aria-expanded={pinned === id} aria-controls={`${uid}-preview`} onClick={() => setPinned(pinned === id ? null : id)} className={`flex min-h-touch min-w-0 items-center gap-2 rounded-full ps-4 pe-2 -outline-offset-2 ${FOCUS}`}>
                <Icon aria-hidden className="size-icon shrink-0" />
                <span className="sr-only">{label}</span>
                <span className="truncate">{name}</span>
                <span className="font-numeric text-xs tabular-nums">{number(tokens)}<span className="sr-only"> Token，预览</span></span>
              </button>
              <button type="button" data-focus={id} aria-label={`移除 ${name}`} onClick={() => remove(id)} className={`grid size-touch shrink-0 place-items-center rounded-full -outline-offset-2 hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
                <X aria-hidden className="size-icon" />
              </button>
            </li>
          )
        })}
      </ul>
      <div id={`${uid}-preview`} className="pcp-preview rounded-md bg-muted p-3 text-sm text-foreground">
        {shown
          ? <div key={shown.id} className="pcp-peek"><p className="font-strong">{shown.name}</p><p className={`mt-1 ${shown.kind === 'code' ? 'font-mono' : ''}`}>{shown.preview}</p></div>
          : <p>指向或点按一份资料，在这里预览内容。</p>}
      </div>
      <TokenMeter ids={ids} />
      <div role="group" aria-label="添加引用" className="flex flex-wrap gap-2">
        {KINDS.map(({ id, label }, i) => {
          const next = nextRef(ids, id)
          return (
            <button
              key={id}
              type="button"
              data-focus={i === 0 ? 'add' : undefined}
              aria-disabled={!next}
              onClick={() => {
                if (!next) return
                dispatch({ type: 'add', kind: id })
                setPinned(next.id)
              }}
              className={`inline-flex min-h-touch items-center gap-2 rounded-md border border-input bg-card px-3 text-sm outline-offset-2 hover:bg-accent hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-40 ${FOCUS}`}
            >
              <Plus aria-hidden className="size-icon" />{next ? `添加${label}` : `${label}都已添加`}
            </button>
          )
        })}
      </div>
    </section>
  )
}
