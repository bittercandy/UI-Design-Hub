import { useId, useReducer, useRef } from 'react'
import { Bell, ChartColumn, Check, CreditCard, Database, Download, KeyRound, Languages, Palette, Search, Star, Table2, type LucideIcon } from 'lucide-react'

export type PluginCategory = 'data' | 'design' | 'collab' | 'finance' | 'security'
export type Kind = 'plugin' | 'template'
export type SortKey = 'installs' | 'stars' | 'updated'

export type MarketItem = {
  id: string
  name: string
  author: string
  kind: Kind
  category: PluginCategory
  description: string
  installs: number
  stars: number
  /** 距上次更新的天数 */
  updatedDays: number
  icon: LucideIcon
}

export const CATEGORIES: { id: PluginCategory; label: string }[] = [
  { id: 'data', label: '数据与报表' },
  { id: 'design', label: '设计与外观' },
  { id: 'collab', label: '协作与通知' },
  { id: 'finance', label: '财务与收款' },
  { id: 'security', label: '安全与权限' }
]

// 虚构的插件与作者，不对应任何真实产品
export const ITEMS: MarketItem[] = [
  { id: 'chart-kit', name: '图表工坊', author: '青禾工具', kind: 'plugin', category: 'data', description: '从表格选区直接生成折线、柱状和漏斗图，数据变动后自动重绘。', installs: 48200, stars: 3120, updatedDays: 3, icon: ChartColumn },
  { id: 'weekly-report', name: '经营周报', author: '周一小组', kind: 'template', category: 'data', description: '收入、留存和待办放在一页，周一早上填三个数字就能发出去。', installs: 31500, stars: 4280, updatedDays: 12, icon: Table2 },
  { id: 'theme-lab', name: '主题实验室', author: '半格设计', kind: 'plugin', category: 'design', description: '批量替换配色与字号，改动前先并排预览，不满意可以整体撤回。', installs: 22600, stars: 2950, updatedDays: 6, icon: Palette },
  { id: 'launch-page', name: '新品发布页', author: '半格设计', kind: 'template', category: 'design', description: '首屏、规格表和常见问题已经排好，换上文案和图片即可上线。', installs: 17800, stars: 1860, updatedDays: 28, icon: Palette },
  { id: 'smart-notify', name: '值班提醒', author: '回声团队', kind: 'plugin', category: 'collab', description: '按排班表把告警发给当天值班的人，十分钟没响应就通知下一位。', installs: 39400, stars: 2240, updatedDays: 1, icon: Bell },
  { id: 'translate', name: '双语对照', author: '译路', kind: 'plugin', category: 'collab', description: '在原文旁边显示译文，术语表由团队共同维护，改一次全站生效。', installs: 27300, stars: 3610, updatedDays: 9, icon: Languages },
  { id: 'billing', name: '账单对账', author: '算盘科技', kind: 'plugin', category: 'finance', description: '每天凌晨比对收款流水与订单，差额逐笔列出，并标明可能原因。', installs: 12900, stars: 980, updatedDays: 4, icon: CreditCard },
  { id: 'budget', name: '部门预算表', author: '周一小组', kind: 'template', category: 'finance', description: '按部门和月份拆分预算，实际支出超过八成时整行变色提醒。', installs: 20100, stars: 1540, updatedDays: 41, icon: Table2 },
  { id: 'access-audit', name: '权限体检', author: '守门人', kind: 'plugin', category: 'security', description: '列出九十天没有使用的权限和离职账号，确认后一次回收。', installs: 9800, stars: 1720, updatedDays: 2, icon: KeyRound },
  { id: 'backup', name: '自动备份', author: '青禾工具', kind: 'plugin', category: 'security', description: '每小时保存一次快照，可以只恢复某一张表，不影响其他数据。', installs: 35700, stars: 2680, updatedDays: 7, icon: Database }
]

export type MarketState = {
  category: PluginCategory | 'all'
  kind: Kind | 'all'
  query: string
  sort: SortKey
  installedOnly: boolean
  installed: string[]
  starred: string[]
  notice: string
}
export type MarketAction =
  | { type: 'category'; value: PluginCategory | 'all' }
  | { type: 'kind'; value: Kind | 'all' }
  | { type: 'query'; value: string }
  | { type: 'sort'; value: SortKey }
  | { type: 'installed-only' }
  | { type: 'toggle-install'; id: string }
  | { type: 'toggle-star'; id: string }
  | { type: 'clear' }

export const initialMarketState: MarketState = {
  category: 'all',
  kind: 'all',
  query: '',
  sort: 'installs',
  installedOnly: false,
  installed: ['smart-notify'],
  starred: ['translate'],
  notice: ''
}

const labelOf = (c: PluginCategory) => CATEGORIES.find(x => x.id === c)!.label

function matches(item: MarketItem, s: MarketState, ignoreCategory = false) {
  const text = `${item.name} ${item.author} ${item.description} ${labelOf(item.category)}`.toLowerCase()
  return (
    (ignoreCategory || s.category === 'all' || item.category === s.category) &&
    (s.kind === 'all' || item.kind === s.kind) &&
    (!s.installedOnly || s.installed.includes(item.id)) &&
    s.query.toLowerCase().trim().split(/\s+/).every(word => text.includes(word))
  )
}

// 排序只看市场公开数据，不计入本人的收藏，避免点一下卡片就跳走
const SORTS: Record<SortKey, { label: string; compare: (a: MarketItem, b: MarketItem) => number }> = {
  installs: { label: '安装量最多', compare: (a, b) => b.installs - a.installs },
  stars: { label: '星标最多', compare: (a, b) => b.stars - a.stars },
  updated: { label: '最近更新', compare: (a, b) => a.updatedDays - b.updatedDays }
}

export const visibleItems = (s: MarketState, items = ITEMS) => items.filter(i => matches(i, s)).toSorted(SORTS[s.sort].compare)
/** 分类旁的数量随搜索词与类型变化，但不受当前分类影响。 */
export const categoryCount = (s: MarketState, c: PluginCategory | 'all', items = ITEMS) =>
  items.filter(i => (c === 'all' || i.category === c) && matches(i, s, true)).length

export function formatCount(n: number) {
  return n >= 10000 ? `${(Math.floor(n / 1000) / 10).toFixed(1)} 万` : n.toLocaleString('en-US')
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])

export function marketReducer(s: MarketState, a: MarketAction): MarketState {
  switch (a.type) {
    case 'category':
      return { ...s, category: a.value, notice: '' }
    case 'kind':
      return { ...s, kind: a.value, notice: '' }
    case 'query':
      return { ...s, query: a.value, notice: '' }
    case 'sort':
      return { ...s, sort: a.value, notice: '' }
    case 'installed-only':
      return { ...s, installedOnly: !s.installedOnly, notice: '' }
    case 'toggle-install': {
      const item = ITEMS.find(i => i.id === a.id)
      if (!item) return s
      return { ...s, installed: toggle(s.installed, a.id), notice: s.installed.includes(a.id) ? `已卸载${item.name}` : `已安装${item.name}，可以在工作区里使用了` }
    }
    case 'toggle-star':
      return { ...s, starred: toggle(s.starred, a.id) }
    case 'clear':
      return { ...s, category: 'all', kind: 'all', query: '', installedOnly: false, notice: '' }
  }
}

const KINDS: { id: Kind | 'all'; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'plugin', label: '插件' },
  { id: 'template', label: '模板' }
]

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `h-control-md rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`

/** 模板用缩略版式示意内容结构，插件用图标，扫一眼就能分清两类。 */
function Cover({ item }: { item: MarketItem }) {
  if (item.kind === 'plugin') {
    return (
      <div aria-hidden className="flex h-28 items-center justify-center bg-surface-sunken text-foreground">
        <item.icon strokeWidth={1.25} className="size-12" />
      </div>
    )
  }
  const table = item.icon === Table2
  return (
    <div aria-hidden className="flex h-28 items-end justify-center overflow-hidden bg-secondary px-6 pt-5">
      <div className="flex h-full w-full max-w-56 flex-col gap-1.5 rounded-t-md border border-b-0 border-border bg-background p-3">
        <span className="h-2 w-2/5 rounded-full bg-foreground" />
        {table ? (
          <span className="grid flex-1 grid-cols-4 gap-1">
            {Array.from({ length: 12 }, (_, i) => <span key={i} className={`rounded-sm ${i < 4 ? 'bg-muted-foreground' : i === 6 ? 'bg-primary' : 'bg-muted'}`} />)}
          </span>
        ) : (
          <span className="flex flex-1 gap-2">
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="h-1.5 rounded-full bg-muted-foreground" />
              <span className="h-1.5 w-3/4 rounded-full bg-muted-foreground" />
              <span className="mt-auto h-3 w-1/2 rounded-sm bg-primary" />
            </span>
            <span className="w-2/5 rounded-sm bg-muted" />
          </span>
        )}
      </div>
    </div>
  )
}

export function MarketplacePluginGrid({ defaultState = initialMarketState }: { defaultState?: MarketState }) {
  const id = useId()
  const [s, dispatch] = useReducer(marketReducer, defaultState)
  const resultsRef = useRef<HTMLHeadingElement>(null)
  const items = visibleItems(s)

  const toggleInstall = (item: MarketItem) => {
    // 只看已安装时卸载会让卡片消失，先把焦点移到结果标题
    if (s.installedOnly && s.installed.includes(item.id)) resultsRef.current?.focus()
    dispatch({ type: 'toggle-install', id: item.id })
  }
  const clear = () => {
    dispatch({ type: 'clear' })
    resultsRef.current?.focus()
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="px-5 pt-8 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-3xl" style={HEADING}>插件与模板市场</h2>
        <p className="mt-1 max-w-prose text-base text-muted-foreground">装上就能用，卸载后你的数据仍会保留。</p>
        <div className="relative mt-5 max-w-2xl">
          <label htmlFor={`${id}-query`} className="sr-only">搜索插件或模板</label>
          <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-4 my-auto size-5 text-muted-foreground" />
          <input
            id={`${id}-query`}
            type="search"
            value={s.query}
            onChange={e => dispatch({ type: 'query', value: e.target.value })}
            placeholder="搜索名称、作者或用途，例如：对账"
            className={`h-control-lg w-full rounded-md border border-input bg-background pr-4 pl-12 text-base text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
          />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-x-8 gap-y-6 px-5 py-7 @3xl:px-8 @4xl:grid-cols-12">
        <fieldset className="min-w-0 @4xl:col-span-3">
          <legend className="mb-2 text-sm font-strong">分类</legend>
          <div className="flex flex-wrap gap-1 @4xl:flex-col">
            {([{ id: 'all', label: '全部分类' }, ...CATEGORIES] as const).map(c => (
              <label key={c.id} className={`flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground has-checked:bg-secondary has-checked:font-strong has-checked:text-secondary-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN}`}>
                <input type="radio" name={`${id}-category`} checked={s.category === c.id} onChange={() => dispatch({ type: 'category', value: c.id })} className="sr-only" />
                {c.label}
                <span data-count={c.id} className="font-numeric tabular-nums">{categoryCount(s, c.id)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="min-w-0 @4xl:col-span-9">
          <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
            <h3 ref={resultsRef} tabIndex={-1} className="text-lg outline-none" style={HEADING}>
              {s.category === 'all' ? '全部分类' : labelOf(s.category)}，{items.length} 个结果
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <fieldset className="flex overflow-hidden rounded-md border border-input">
                <legend className="sr-only">类型</legend>
                {KINDS.map(k => (
                  <label key={k.id} className={`inline-flex h-control-md cursor-pointer items-center px-3 text-sm has-checked:bg-primary has-checked:text-primary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
                    <input type="radio" name={`${id}-kind`} checked={s.kind === k.id} onChange={() => dispatch({ type: 'kind', value: k.id })} className="sr-only" />
                    {k.label}
                  </label>
                ))}
              </fieldset>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch">
                <input type="checkbox" checked={s.installedOnly} onChange={() => dispatch({ type: 'installed-only' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
                只看已安装
              </label>
              <div>
                <label htmlFor={`${id}-sort`} className="sr-only">排序方式</label>
                <select id={`${id}-sort`} value={s.sort} onChange={e => dispatch({ type: 'sort', value: e.target.value as SortKey })} className={`${FIELD} cursor-pointer`}>
                  {(Object.keys(SORTS) as SortKey[]).map(k => <option key={k} value={k}>{SORTS[k].label}</option>)}
                </select>
              </div>
            </div>
          </div>
          <p role="status" className="mt-2 min-h-5 text-sm text-success">{s.notice}</p>

          {items.length === 0 ? (
            <div data-empty="true" className="mt-3 border-t border-border py-10">
              <p className="text-lg" style={HEADING}>{s.installedOnly && s.installed.length === 0 ? '还没有安装任何插件' : '没有找到匹配的插件或模板'}</p>
              <p className="mt-1 text-sm text-muted-foreground">换个关键词，或者清除筛选看看全部内容。</p>
              <button type="button" onClick={clear} className={`mt-4 inline-flex h-control-md cursor-pointer items-center rounded-md border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>清除筛选</button>
            </div>
          ) : (
            <ul aria-label="搜索结果" className="mt-3 grid grid-cols-1 gap-5 @xl:grid-cols-2 @5xl:grid-cols-3">
              {items.map(item => {
                const installed = s.installed.includes(item.id)
                const starred = s.starred.includes(item.id)
                return (
                  <li key={item.id} data-item={item.id} data-installed={installed} className="flex flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground">
                    <Cover item={item} />
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-lg" style={HEADING}>{item.name}</h4>
                          <p className="text-sm text-muted-foreground">{item.author}的{item.kind === 'plugin' ? '插件' : '模板'}</p>
                        </div>
                        <button
                          type="button"
                          aria-pressed={starred}
                          onClick={() => dispatch({ type: 'toggle-star', id: item.id })}
                          className={`inline-flex h-control-sm shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}
                        >
                          <Star aria-hidden className={`size-4 ${starred ? 'fill-primary text-primary' : 'text-muted-foreground'}`} />
                          <span className="sr-only">给{item.name}加星标，当前</span>
                          <span className="font-numeric tabular-nums">{formatCount(item.stars + (starred ? 1 : 0))}</span>
                        </button>
                      </div>
                      <p className="mt-2 mb-4 text-sm">{item.description}</p>
                      <div className="mt-auto flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">
                          <span className="font-numeric tabular-nums">{formatCount(item.installs)}</span> 次安装
                          <span className="block">{item.updatedDays} 天前更新</span>
                        </p>
                        <button
                          type="button"
                          aria-pressed={installed}
                          onClick={() => toggleInstall(item)}
                          className={`inline-flex h-control-md shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-strong transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${installed ? 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground' : 'border-primary bg-primary text-primary-foreground hover:bg-primary/88'}`}
                        >
                          {installed ? <Check aria-hidden className="size-4 text-success" /> : <Download aria-hidden className="size-4" />}
                          {installed ? '已安装' : '安装'}
                          <span className="sr-only">{item.name}</span>
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
