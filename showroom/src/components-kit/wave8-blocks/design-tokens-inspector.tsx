import { useEffect, useId, useReducer, useRef, useState } from 'react'
import { Check, Copy, Search } from 'lucide-react'

export type GroupId = 'color' | 'type' | 'radius' | 'space'
export type SampleProp = 'backgroundColor' | 'fontSize' | 'fontFamily' | 'fontWeight' | 'letterSpacing' | 'borderRadius' | 'width'
export type Token = {
  id: string
  group: GroupId
  name: string
  /** 可直接写进样式的取值；派生值没有自己的变量，写成 calc */
  value: string
  /** 对应的 Tailwind 工具类 */
  className: string
  use: string
  prop: SampleProp
  /** 放在这个底色上的文字颜色 */
  on?: string
}

export const GROUPS: Record<GroupId, string> = { color: '色板', type: '排版', radius: '圆角', space: '间距' }
export const GROUP_IDS = Object.keys(GROUPS) as GroupId[]

const color = (id: string, name: string, value: string, use: string, on?: string): Token => ({ id, group: 'color', name, value, className: `bg-${id}`, use, prop: 'backgroundColor', on })
const token = (group: GroupId, prop: SampleProp, id: string, name: string, value: string, className: string, use: string): Token => ({ id, group, name, value, className, use, prop })

export const TOKENS: Token[] = [
  color('background', '页面底色', 'var(--background)', '整个页面的底', 'var(--foreground)'),
  color('foreground', '正文', 'var(--foreground)', '标题、正文与图标', 'var(--background)'),
  color('primary', '主色', 'var(--primary)', '主要按钮与选中状态', 'var(--primary-foreground)'),
  color('brand', '品牌色', 'var(--brand)', '标志与品牌强调', 'var(--brand-foreground)'),
  color('secondary', '次级底色', 'var(--secondary)', '次要按钮与选中行', 'var(--secondary-foreground)'),
  color('card', '卡片', 'var(--card)', '侧栏、卡片与浮层内容', 'var(--card-foreground)'),
  color('surface-sunken', '下沉底色', 'var(--surface-sunken)', '代码区与凹陷区域', 'var(--foreground)'),
  color('muted', '弱化底色', 'var(--muted)', '占位、轨道与停用状态', 'var(--muted-foreground)'),
  color('accent', '悬停底色', 'var(--accent)', '只用于悬停与选中', 'var(--accent-foreground)'),
  color('success', '成功', 'var(--success)', '完成、通过', 'var(--success-foreground)'),
  color('warning', '提醒', 'var(--warning)', '需要留意，还没出错', 'var(--warning-foreground)'),
  color('destructive', '危险', 'var(--destructive)', '错误与不可恢复的操作', 'var(--destructive-foreground)'),
  color('info', '信息', 'var(--info)', '中性提示', 'var(--info-foreground)'),
  color('border', '分隔线', 'var(--border)', '分隔线与容器描边'),
  color('input', '输入框描边', 'var(--input)', '表单控件的边界'),
  color('ring', '焦点环', 'var(--ring)', '键盘聚焦时的外框'),
  token('type', 'fontFamily', 'font-heading', '标题字体', 'var(--typo-heading)', 'font-heading', '各级标题'),
  token('type', 'fontFamily', 'font-sans', '正文字体', 'var(--typo-body)', 'font-sans', '段落与控件'),
  token('type', 'fontFamily', 'font-mono', '等宽字体', 'var(--typo-mono)', 'font-mono', '代码与变量名'),
  token('type', 'fontFamily', 'font-numeric', '数字字体', 'var(--typo-numeric)', 'font-numeric', '金额与表格数字'),
  token('type', 'fontSize', 'text-sm', '小号字', 'calc(var(--density-text-base) / var(--typo-scale-ratio))', 'text-sm', '说明与表格'),
  token('type', 'fontSize', 'text-base', '正文字号', 'var(--density-text-base)', 'text-base', '默认字号'),
  token('type', 'fontSize', 'text-lg', '大号字', 'calc(var(--density-text-base) * var(--typo-scale-ratio))', 'text-lg', '小节标题'),
  token('type', 'fontWeight', 'font-weight-heading', '标题字重', 'var(--typo-weight-heading)', 'font-(weight:--typo-weight-heading)', '与标题字体一起使用'),
  token('type', 'fontWeight', 'font-weight-strong', '强调字重', 'var(--typo-weight-strong)', 'font-strong', '按钮与关键词'),
  token('type', 'letterSpacing', 'tracking-heading', '标题字距', 'var(--typo-tracking-heading)', 'tracking-heading', '大标题收紧或放松'),
  token('radius', 'borderRadius', 'rounded-sm', '小圆角', 'calc(var(--radius) * 0.5)', 'rounded-sm', '标签与进度条'),
  token('radius', 'borderRadius', 'rounded-md', '中圆角', 'calc(var(--radius) * 0.75)', 'rounded-md', '按钮与输入框'),
  token('radius', 'borderRadius', 'rounded-lg', '基准圆角', 'var(--radius)', 'rounded-lg', '卡片与弹窗'),
  token('radius', 'borderRadius', 'rounded-xl', '大圆角', 'calc(var(--radius) * 1.5)', 'rounded-xl', '大面积容器'),
  token('space', 'width', 'unit', '间距单位', 'var(--density-unit)', 'p-1', '所有内外边距的倍数基准'),
  token('space', 'width', 'icon', '图标尺寸', 'var(--density-icon)', 'size-icon', '控件内的图标'),
  token('space', 'width', 'control-sm', '小号控件高度', 'var(--density-control-sm)', 'h-control-sm', '筛选标签'),
  token('space', 'width', 'control-md', '中号控件高度', 'var(--density-control-md)', 'h-control-md', '按钮与下拉框'),
  token('space', 'width', 'control-lg', '大号控件高度', 'var(--density-control-lg)', 'h-control-lg', '主要按钮与表单'),
  token('space', 'width', 'row', '列表行高', 'var(--density-row)', 'h-row', '表格与列表'),
  token('space', 'width', 'touch', '最小触控尺寸', 'var(--base-touch-min)', 'min-h-touch', '触屏上的点击区域')
]
export const tokenOf = (id: string) => TOKENS.find(t => t.id === id)!

export type FormatId = 'value' | 'name' | 'class'
export const FORMATS: Record<FormatId, string> = { value: '样式取值', name: '变量名', class: '工具类' }
/** 派生值没有自己的变量名，复制变量名时给出它所依赖的变量 */
export function copyText(t: Token, format: FormatId) {
  if (format === 'class') return t.className
  return format === 'value' ? t.value : [...t.value.matchAll(/--[\w-]+/g)].map(m => m[0]).join(', ')
}

/** 空格分隔的词需要全部命中，名称、用途、变量与工具类都参与检索 */
export function searchTokens(query: string, group: GroupId | 'all') {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return TOKENS.filter(t => (group === 'all' || t.group === group) && words.every(w => `${t.name} ${t.use} ${t.value} ${t.className} ${GROUPS[t.group]}`.toLowerCase().includes(w)))
}
/** 浏览器会算出很长的小数，保留两位即可 */
export const tidy = (value: string) => value.replace(/\d+\.\d{3,}/g, n => String(Number(Number(n).toFixed(2))))

export type InspectorState = { query: string; group: GroupId | 'all'; format: FormatId; selected: string; copied: string | null; notice: string }
export type InspectorAction =
  | { type: 'query'; value: string }
  | { type: 'group'; value: GroupId | 'all' }
  | { type: 'format'; value: FormatId }
  | { type: 'select'; id: string }
  | { type: 'copied'; id: string }
  | { type: 'copy-failed'; id: string }
  | { type: 'clear' }

export const initialInspectorState: InspectorState = { query: '', group: 'all', format: 'value', selected: 'primary', copied: null, notice: '' }

export function inspectorReducer(s: InspectorState, a: InspectorAction): InspectorState {
  switch (a.type) {
    case 'query': return { ...s, query: a.value }
    case 'group': return { ...s, group: a.value }
    case 'format': return { ...s, format: a.value, copied: null, notice: '' }
    case 'select': return { ...s, selected: a.id }
    case 'copied': return { ...s, selected: a.id, copied: a.id, notice: `已复制 ${copyText(tokenOf(a.id), s.format)}` }
    case 'copy-failed': return { ...s, selected: a.id, copied: null, notice: '浏览器不允许访问剪贴板，请选中文字手动复制' }
    case 'clear': return { ...s, query: '', group: 'all' }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const SEGMENT = 'relative inline-flex h-control-md cursor-pointer items-center px-3 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-md:min-h-touch'

/** 用一个隐藏节点逐个量出当前主题下的实际取值，换肤后重新测量 */
function measure(host: HTMLElement) {
  const probe = document.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  host.append(probe)
  const out: Record<string, string> = {}
  for (const t of TOKENS) {
    const prop = t.prop.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)
    probe.removeAttribute('style')
    probe.style.setProperty('position', 'absolute')
    probe.style.setProperty('visibility', 'hidden')
    probe.style.setProperty(prop, t.value)
    out[t.id] = tidy(getComputedStyle(probe).getPropertyValue(prop))
  }
  probe.remove()
  return out
}

function Specimen({ token: t }: { token: Token }) {
  const style = { [t.prop]: t.value }
  if (t.group === 'color') return <div className="flex h-48 items-end border border-border p-4 text-lg" style={{ ...style, color: t.on }}>{t.on && '配套的文字颜色'}</div>
  if (t.group === 'type') return <div className="flex h-48 flex-col justify-center overflow-hidden border border-border bg-background px-4 text-foreground"><p className={t.prop === 'fontSize' ? '' : 'text-2xl'} style={style}>周六下午三点，江边见 Aa 0123</p></div>
  if (t.group === 'radius') return <div className="flex h-48 items-center justify-center border border-border bg-background"><span className="size-32 bg-primary" style={style} /></div>
  return <div className="flex h-48 items-center justify-center border border-border bg-background"><span className="aspect-square bg-primary" style={style} /></div>
}

function Swatch({ token: t }: { token: Token }) {
  const style = { [t.prop]: t.value }
  if (t.group === 'color') return <span className="block size-9 rounded-sm border border-border" style={style} />
  if (t.group === 'type') return <span className="block w-9 truncate text-center text-lg leading-none" style={style}>Aa</span>
  if (t.group === 'radius') return <span className="block size-9 border border-primary bg-secondary" style={style} />
  return <span className="block h-2 max-w-full bg-primary" style={style} />
}

export function DesignTokensInspector({ defaultState = initialInspectorState }: { defaultState?: InspectorState }) {
  const id = useId()
  const [s, dispatch] = useReducer(inspectorReducer, defaultState)
  const [values, setValues] = useState<Record<string, string>>({})
  const hostRef = useRef<HTMLElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const list = searchTokens(s.query, s.group)
  const current = tokenOf(s.selected)

  useEffect(() => {
    const read = () => { if (hostRef.current) setValues(measure(hostRef.current)) }
    read()
    // 主题通过根节点的 class 与 data 属性切换，跟着重新读取
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true })
    addEventListener('resize', read)
    return () => { observer.disconnect(); removeEventListener('resize', read) }
  }, [])

  const copy = async (t: Token) => {
    try {
      await navigator.clipboard.writeText(copyText(t, s.format))
      dispatch({ type: 'copied', id: t.id })
    } catch {
      dispatch({ type: 'copy-failed', id: t.id })
    }
  }

  return (
    <section ref={hostRef} aria-label="设计令牌检视" className="@container relative bg-background text-foreground">
      <header className="px-5 pt-8 pb-5 @3xl:px-8">
        <h2 className="text-2xl" style={HEADING}>设计令牌</h2>
        <p className="mt-1 text-sm text-muted-foreground">数值从当前主题实时读取，切换主题后自动更新</p>
      </header>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
        <div className="border-border bg-card px-5 py-6 text-card-foreground @max-4xl:border-b @3xl:px-8 @4xl:col-span-5 @4xl:border-r">
          <div data-specimen={current.id} className="@4xl:sticky @4xl:top-6">
            <Specimen token={current} />
            <h3 className="mt-4 text-xl" style={HEADING}>{current.name}</h3>
            <p className="text-sm text-muted-foreground">{current.use}</p>
            <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
              {[['当前值', values[current.id] ?? '读取中'], ['样式取值', current.value], ['工具类', current.className]].map(([k, v]) => (
                <div key={k} className="flex gap-4 py-2.5"><dt className="w-16 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 font-mono break-words">{v}</dd></div>
              ))}
            </dl>
            <button type="button" onClick={() => copy(current)} className={`mt-4 inline-flex min-h-control-lg max-w-full cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-1.5 text-left text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
              <Copy aria-hidden className="size-4 shrink-0" />复制{FORMATS[s.format]}
            </button>
            <p role="status" className="mt-2 min-h-5 text-sm break-words">{s.notice}</p>
          </div>
        </div>

        <div className="min-w-0 px-5 py-6 @3xl:px-8 @4xl:col-span-7">
          <label htmlFor={`${id}-query`} className="sr-only">搜索令牌</label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
            <input ref={searchRef} id={`${id}-query`} type="search" placeholder="名称、用途或变量名" value={s.query} onChange={e => dispatch({ type: 'query', value: e.target.value })} className={`h-control-lg w-full rounded-md border border-input bg-background pr-3 pl-9 text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`} />
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            <fieldset className="min-w-0 flex overflow-hidden rounded-md border border-input">
              <legend className="sr-only">分组</legend>
              {(['all', ...GROUP_IDS] as const).map(g => (
                <label key={g} className={SEGMENT}>
                  <input type="radio" name={`${id}-group`} checked={s.group === g} onChange={() => dispatch({ type: 'group', value: g })} className="sr-only" />{g === 'all' ? '全部' : GROUPS[g]}
                </label>
              ))}
            </fieldset>
            <div className="flex items-center gap-2">
              <label htmlFor={`${id}-format`} className="text-sm">复制为</label>
              <select id={`${id}-format`} value={s.format} onChange={e => dispatch({ type: 'format', value: e.target.value as FormatId })} className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}>
                {(Object.keys(FORMATS) as FormatId[]).map(f => <option key={f} value={f}>{FORMATS[f]}</option>)}
              </select>
            </div>
          </div>
          <p role="status" className="sr-only">{`找到 ${list.length} 个令牌`}</p>

          {list.length === 0 && (
            <div data-empty="true" className="py-10 text-sm">
              <p>没有匹配的令牌，换个词试试。</p>
              <button type="button" onClick={() => { searchRef.current?.focus(); dispatch({ type: 'clear' }) }} className={`mt-2 cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>清除条件</button>
            </div>
          )}
          {GROUP_IDS.map(g => {
            const items = list.filter(t => t.group === g)
            return items.length > 0 && (
              <fieldset key={g} data-group={g} className="min-w-0 mt-6">
                <legend className="text-base font-strong">{GROUPS[g]}<span className="ml-2 font-numeric text-sm font-body text-muted-foreground tabular-nums">{items.length}</span></legend>
                <div className="mt-2 divide-y divide-border border-y border-border">
                  {items.map(t => (
                    <div key={t.id} data-token={t.id} className={`flex items-center ${t.id === current.id ? 'bg-secondary text-secondary-foreground' : ''}`}>
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-2 py-2 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-md:min-h-touch">
                        <input type="radio" name={`${id}-token`} checked={t.id === current.id} onChange={() => dispatch({ type: 'select', id: t.id })} className="sr-only" />
                        <span aria-hidden className="w-12 shrink-0"><Swatch token={t} /></span>
                        <span className="min-w-0 flex-1 text-sm"><span className="block font-strong">{t.name}</span><span className="block truncate font-mono">{copyText(t, s.format)}</span></span>
                        <span className="hidden max-w-40 truncate font-mono text-sm @2xl:block">{values[t.id]}</span>
                      </label>
                      <button type="button" onClick={() => copy(t)} className={`mr-1 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}>
                        {s.copied === t.id ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}<span className="sr-only">复制{t.name}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </fieldset>
            )
          })}
        </div>
      </div>
    </section>
  )
}
