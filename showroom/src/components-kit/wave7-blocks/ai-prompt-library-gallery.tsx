import { useId, useReducer, useRef } from 'react'
import { Copy, Search } from 'lucide-react'

export type RoleId = 'product' | 'marketing' | 'support' | 'engineer' | 'hr'
export type SceneId = 'write' | 'analyze' | 'reply' | 'plan'
export type Slot = { key: string; label: string; example: string; kind?: 'long' | 'choice'; options?: string[] }
export type Prompt = { id: string; title: string; summary: string; role: RoleId; scene: SceneId; uses: number; slots: Slot[]; template: string }

export const ROLES: Record<RoleId, string> = { product: '产品', marketing: '运营', support: '客服', engineer: '研发', hr: '人事' }
export const SCENES: Record<SceneId, string> = { write: '写内容', analyze: '做分析', reply: '回消息', plan: '列计划' }
export const ROLE_IDS = Object.keys(ROLES) as RoleId[]
export const SCENE_IDS = Object.keys(SCENES) as SceneId[]

const TONE: Slot = { key: 'tone', label: '语气', kind: 'choice', options: ['平实直接', '温和体谅', '正式稳重'], example: '温和体谅' }

export const PROMPTS: Prompt[] = [
  {
    id: 'interview-notes', title: '把访谈记录整理成发现', summary: '区分用户原话与你的推断，避免过度解读', role: 'product', scene: 'analyze', uses: 1860,
    slots: [
      { key: 'product', label: '产品', example: '社区团购小程序' },
      { key: 'question', label: '想弄清的问题', example: '为什么很多人下单后又取消' },
      { key: 'notes', label: '访谈记录', kind: 'long', example: '用户 A：我看到自提点要走二十分钟，就退了。' }
    ],
    template: '我在做{{product}}的用户访谈，想弄清：{{question}}。\n\n请根据下面的记录整理出不超过 5 条发现。每条先引用用户原话，再写你的推断，并标明把握程度。记录里没有依据的内容不要写。\n\n访谈记录：\n{{notes}}'
  },
  {
    id: 'apology-reply', title: '回复一条投诉', summary: '先认错、再说补救，不推卸也不过度承诺', role: 'support', scene: 'reply', uses: 2430,
    slots: [
      { key: 'complaint', label: '顾客说了什么', kind: 'long', example: '蛋糕送到时已经塌了，孩子生日全毁了。' },
      { key: 'remedy', label: '能提供的补救', example: '全额退款，并在今天 18 点前补送一个' },
      TONE
    ],
    template: '你是一名客服。请回复下面这条投诉，语气{{tone}}，不超过 120 字。\n\n第一句承认具体的问题，不要用“给您带来不便”这类套话；接着说明补救办法：{{remedy}}。不要承诺这之外的内容。\n\n顾客原话：\n{{complaint}}'
  },
  {
    id: 'launch-post', title: '写一篇活动推文', summary: '从读者能得到什么写起，给出三个标题备选', role: 'marketing', scene: 'write', uses: 1975,
    slots: [
      { key: 'event', label: '活动', example: '周六旧书交换市集' },
      { key: 'reader', label: '写给谁看', example: '住在附近、周末带孩子出门的家长' },
      { key: 'facts', label: '必须写到的信息', kind: 'long', example: '7月25日 10 点到 16 点，江边草坪，带 3 本书可换 3 本' }
    ],
    template: '为“{{event}}”写一篇推文，读者是{{reader}}。\n\n开头直接说读者能得到什么，不要用提问或感叹句。正文 300 字以内，并准确写出以下信息：{{facts}}。\n\n最后给出 3 个标题，每个不超过 20 字。'
  },
  {
    id: 'code-review', title: '审一段代码改动', summary: '只报会出错的问题，不挑风格', role: 'engineer', scene: 'analyze', uses: 3120,
    slots: [
      { key: 'language', label: '语言或框架', example: 'TypeScript' },
      { key: 'goal', label: '这次改动的目的', example: '支付回调重复到达时不再重复发货' },
      { key: 'diff', label: '代码改动', kind: 'long', example: 'if (order.paid) return\nawait ship(order)' }
    ],
    template: '请审查下面这段 {{language}} 改动。它的目的是：{{goal}}。\n\n只指出会导致错误结果、数据丢失或安全问题的地方，每条说明触发条件和修改建议。风格与命名不用提。如果没有发现问题，直接说没有。\n\n{{diff}}'
  },
  {
    id: 'job-post', title: '写一份招聘启事', summary: '写清楚每天做什么，去掉空泛要求', role: 'hr', scene: 'write', uses: 890,
    slots: [
      { key: 'job', label: '岗位', example: '门店烘焙师' },
      { key: 'duties', label: '日常工作', kind: 'long', example: '每天 5 点到店，负责当天全部面包的发酵与烘烤' },
      { key: 'offer', label: '薪资与福利', example: '月薪 8,000 到 11,000，做五休二' }
    ],
    template: '为“{{job}}”写一份招聘启事。\n\n日常工作：{{duties}}\n薪资与福利：{{offer}}\n\n按“每天做什么、需要会什么、我们提供什么”三部分来写。必备条件不超过 4 条，不要出现“抗压能力强”这类无法衡量的要求，也不要限制年龄和性别。'
  },
  {
    id: 'launch-plan', title: '倒排上线计划', summary: '从上线日往回排，标出不能延的环节', role: 'product', scene: 'plan', uses: 1320,
    slots: [
      { key: 'feature', label: '要上线什么', example: '会员积分兑换' },
      { key: 'date', label: '上线日期', example: '8月20日' },
      { key: 'team', label: '参与的人', example: '2 名前端、1 名后端、1 名测试' }
    ],
    template: '我们要在{{date}}上线“{{feature}}”，参与的人有：{{team}}。\n\n请从上线日往回倒排计划，用表格列出日期、任务、负责人和前置条件。标出延误一天就会影响上线的环节，并预留两天处理意外。信息不够时先向我提问。'
  },
  {
    id: 'incident-notice', title: '写故障通知', summary: '说清影响谁、现在怎样、下次何时更新', role: 'engineer', scene: 'reply', uses: 760,
    slots: [
      { key: 'impact', label: '影响了什么', example: '约三成用户无法登录' },
      { key: 'progress', label: '目前进展', example: '已找到原因，正在回滚' },
      { key: 'next', label: '下次更新时间', example: '15:30' },
      { ...TONE, example: '平实直接' }
    ],
    template: '写一则发给用户的故障通知，语气{{tone}}，不超过 100 字。\n\n影响：{{impact}}\n进展：{{progress}}\n下次更新：{{next}}\n\n不要使用技术术语，不要猜测尚未确认的原因，也不要承诺恢复时间。'
  },
  {
    id: 'content-calendar', title: '排一个月的内容选题', summary: '每个选题都对应一个真实的读者问题', role: 'marketing', scene: 'plan', uses: 1140,
    slots: [
      { key: 'account', label: '账号定位', example: '教上班族做简单晚饭' },
      { key: 'pace', label: '更新频率', kind: 'choice', options: ['每周 1 篇', '每周 2 篇', '每周 3 篇'], example: '每周 2 篇' }
    ],
    template: '我的账号定位是：{{account}}，{{pace}}。\n\n请排出下个月的选题表，每个选题写明读者会搜索的问题、一句话要点，以及需要提前准备的素材。相邻两篇不要属于同一类型。'
  }
]

export type Piece = { text: string; slot?: Slot; filled?: boolean }
export type Values = Record<string, string>
/** 把模板拆成普通文字与插槽；未填写的插槽保留名称，方便在预览里定位 */
export function compose(p: Prompt, values: Values): Piece[] {
  return p.template.split(/(\{\{\w+\}\})/).filter(Boolean).map(part => {
    const slot = p.slots.find(x => `{{${x.key}}}` === part)
    if (!slot) return { text: part }
    const value = (values[slot.key] ?? '').trim()
    return value ? { text: value, slot, filled: true } : { text: slot.label, slot, filled: false }
  })
}
/** 复制出去的文字：没填的地方用【】标出，粘贴后一眼能看到 */
export const promptText = (p: Prompt, values: Values) => compose(p, values).map(x => (x.slot && !x.filled ? `【${x.text}】` : x.text)).join('')
export const emptySlots = (p: Prompt, values: Values) => p.slots.filter(x => !(values[x.key] ?? '').trim())

export type LibraryState = { role: RoleId | 'all'; scene: SceneId | 'all'; query: string; selected: string; values: Record<string, Values>; notice: string }
export type LibraryAction =
  | { type: 'role'; value: RoleId | 'all' }
  | { type: 'scene'; value: SceneId | 'all' }
  | { type: 'query'; value: string }
  | { type: 'clear' }
  | { type: 'select'; id: string }
  | { type: 'fill'; key: string; value: string }
  | { type: 'example' }
  | { type: 'reset' }
  | { type: 'notice'; value: string }

export const initialLibraryState: LibraryState = {
  role: 'all', scene: 'all', query: '', selected: 'apology-reply', notice: '',
  values: { 'apology-reply': { remedy: '全额退款，并在今天 18 点前补送一个', tone: '温和体谅' } }
}
export const promptOf = (id: string) => PROMPTS.find(p => p.id === id)!

export function filterPrompts(f: Pick<LibraryState, 'role' | 'scene' | 'query'>) {
  const words = f.query.toLowerCase().trim().split(/\s+/)
  return PROMPTS.filter(p => {
    if ((f.role !== 'all' && p.role !== f.role) || (f.scene !== 'all' && p.scene !== f.scene)) return false
    const text = [p.title, p.summary, p.template, ROLES[p.role], SCENES[p.scene]].join(' ').toLowerCase()
    return words.every(w => text.includes(w))
  }).toSorted((a, b) => b.uses - a.uses)
}

const refilter = (s: LibraryState, change: Partial<LibraryState>): LibraryState => {
  const next = { ...s, ...change, notice: '' }
  const list = filterPrompts(next)
  // 正在编辑的模板被筛掉时换成第一个结果；没有结果则保持不变，已填内容始终保留
  return list.length === 0 || list.some(p => p.id === next.selected) ? next : { ...next, selected: list[0].id }
}
const setValues = (s: LibraryState, values: Values): LibraryState => ({ ...s, notice: '', values: { ...s.values, [s.selected]: values } })

export function libraryReducer(s: LibraryState, a: LibraryAction): LibraryState {
  const values = s.values[s.selected] ?? {}
  switch (a.type) {
    case 'role': return refilter(s, { role: a.value })
    case 'scene': return refilter(s, { scene: a.value })
    case 'query': return refilter(s, { query: a.value })
    case 'clear': return refilter(s, { role: 'all', scene: 'all', query: '' })
    case 'select': return { ...s, selected: a.id, notice: '' }
    case 'fill': return setValues(s, { ...values, [a.key]: a.value })
    case 'example': {
      // 只补空着的，不覆盖已经写好的内容
      const examples = emptySlots(promptOf(s.selected), values).map(x => [x.key, x.example])
      return setValues(s, { ...values, ...Object.fromEntries(examples) })
    }
    case 'reset': return setValues(s, {})
    case 'notice': return { ...s, notice: a.value }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const FIELD = `block w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`
const LINK = `cursor-pointer rounded-sm text-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`

export function AiPromptLibraryGallery({ defaultState = initialLibraryState }: { defaultState?: LibraryState }) {
  const id = useId()
  const [s, dispatch] = useReducer(libraryReducer, defaultState)
  const searchRef = useRef<HTMLInputElement>(null)
  const firstSlotRef = useRef<HTMLDivElement>(null)
  const list = filterPrompts(s)
  const prompt = promptOf(s.selected)
  const values = s.values[prompt.id] ?? {}
  const missing = emptySlots(prompt, values)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(promptText(prompt, values))
      dispatch({ type: 'notice', value: missing.length > 0 ? `已复制，还有 ${missing.length} 处没填，已用【】标出` : '已复制，可以直接粘贴使用' })
    } catch {
      dispatch({ type: 'notice', value: '浏览器不允许访问剪贴板，请选中预览里的文字后手动复制' })
    }
  }
  const chips = <T extends string>(legend: string, name: string, value: T | 'all', options: Record<T, string>, onChange: (v: T | 'all') => void) => (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="float-left mr-2 text-sm text-muted-foreground">{legend}</legend>
      {(['all', ...Object.keys(options)] as (T | 'all')[]).map(v => (
        <label key={v} className={`relative inline-flex h-control-sm cursor-pointer items-center rounded-full border border-input px-3 text-sm has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground max-md:min-h-touch ${FOCUS_WITHIN}`}>
          <input type="radio" name={`${id}-${name}`} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
          {v === 'all' ? '全部' : options[v]}
        </label>
      ))}
    </fieldset>
  )

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <header className="px-5 pt-8 pb-6 @3xl:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>提示词模板</h2>
            <p className="mt-1 text-sm text-muted-foreground">选一个模板，填上你的情况，复制到任意 AI 助手里使用。</p>
          </div>
          <div className="relative w-full @2xl:w-72">
            <label htmlFor={`${id}-query`} className="sr-only">搜索模板</label>
            <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
            <input ref={searchRef} id={`${id}-query`} type="search" value={s.query} onChange={e => dispatch({ type: 'query', value: e.target.value })} placeholder="搜索标题或内容" className={`${FIELD} h-control-md pl-9`} />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-10 gap-y-3">
          {chips('角色', 'role', s.role, ROLES, value => dispatch({ type: 'role', value }))}
          {chips('场景', 'scene', s.scene, SCENES, value => dispatch({ type: 'scene', value }))}
        </div>
      </header>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
        <div className="@4xl:col-span-5 @4xl:border-r @4xl:border-border">
          <p role="status" className="px-5 pt-4 pb-2 text-sm text-muted-foreground @3xl:px-8">{list.length > 0 ? `${list.length} 个模板，按使用次数排序` : '没有找到模板'}</p>
          {list.length === 0 ? (
            <div data-empty="true" className="px-5 pb-8 text-sm @3xl:px-8">
              <p>换个说法试试，或者看看全部模板。</p>
              <button type="button" onClick={() => { searchRef.current?.focus(); dispatch({ type: 'clear' }) }} className={`mt-2 ${LINK}`}>清除筛选</button>
            </div>
          ) : (
            <ul aria-label="模板列表" className="divide-y divide-border border-y border-border @4xl:border-b-0">
              {list.map(p => (
                <li key={p.id} data-prompt={p.id}>
                  <button type="button" aria-current={p.id === prompt.id ? 'true' : undefined} onClick={() => dispatch({ type: 'select', id: p.id })} className={`block w-full cursor-pointer border-l-4 border-transparent py-4 pr-5 pl-4 text-left transition-colors hover:bg-accent hover:text-accent-foreground aria-current:border-primary aria-current:bg-secondary aria-current:text-secondary-foreground motion-reduce:transition-none @3xl:pl-7 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}>
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-strong">{p.title}</span>
                      <span className="shrink-0 text-sm text-muted-foreground">{ROLES[p.role]}，{SCENES[p.scene]}</span>
                    </span>
                    <span className="mt-0.5 block text-sm">{p.summary}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">用过 <span className="font-numeric tabular-nums">{p.uses.toLocaleString('en-US')}</span> 次，需要填 {p.slots.length} 项</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <article aria-labelledby={`${id}-prompt`} data-detail={prompt.id} data-missing={missing.length} className="min-w-0 px-5 py-6 @3xl:px-8 @4xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h3 id={`${id}-prompt`} className="text-xl" style={HEADING}>{prompt.title}</h3>
            <div className="flex gap-4">
              {missing.length > 0 && <button type="button" onClick={() => { firstSlotRef.current?.querySelector<HTMLElement>('input,textarea,select')?.focus(); dispatch({ type: 'example' }) }} className={LINK}>用示例补全</button>}
              {missing.length < prompt.slots.length && <button type="button" onClick={() => { firstSlotRef.current?.querySelector<HTMLElement>('input,textarea,select')?.focus(); dispatch({ type: 'reset' }) }} className={LINK}>清空</button>}
            </div>
          </div>
          <div ref={firstSlotRef} className="mt-4 grid grid-cols-1 gap-4 @2xl:grid-cols-2">
            {prompt.slots.map(slot => {
              const field = `${id}-${prompt.id}-${slot.key}`
              const shared = { id: field, value: values[slot.key] ?? '', onChange: (e: { target: { value: string } }) => dispatch({ type: 'fill', key: slot.key, value: e.target.value }) }
              return (
                <div key={field} className={slot.kind === 'long' ? '@2xl:col-span-2' : ''}>
                  <label htmlFor={field} className="mb-1.5 block text-sm font-strong">{slot.label}</label>
                  {slot.kind === 'choice' ? (
                    <select {...shared} className={`${FIELD} h-control-md cursor-pointer`}>
                      <option value="">请选择</option>
                      {slot.options!.map(o => <option key={o}>{o}</option>)}
                    </select>
                  ) : slot.kind === 'long'
                    ? <textarea {...shared} rows={3} placeholder={`例如：${slot.example}`} className={`${FIELD} resize-y py-2`} />
                    : <input {...shared} type="text" autoComplete="off" placeholder={`例如：${slot.example}`} className={`${FIELD} h-control-md`} />}
                </div>
              )
            })}
          </div>

          <div className="mt-6 rounded-lg border border-border bg-card text-card-foreground">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
              <p className="text-sm">{missing.length > 0 ? `还差 ${missing.map(x => `“${x.label}”`).join('、')}` : '已全部填好'}</p>
              <button type="button" onClick={copy} className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                <Copy aria-hidden className="size-4" />复制提示词
              </button>
            </div>
            <p data-preview="true" className="px-5 py-5 leading-relaxed break-words whitespace-pre-wrap">
              {compose(prompt, values).map((x, i) => (x.slot
                ? <span key={i} data-slot={x.slot.key} data-filled={x.filled} className={x.filled ? 'border-b-2 border-primary' : 'rounded-sm border border-dashed border-muted-foreground px-1.5 text-muted-foreground'}>{x.text}</span>
                : x.text))}
            </p>
          </div>
          <p role="status" className="mt-2 min-h-5 text-sm">{s.notice}</p>
        </article>
      </div>
    </section>
  )
}
