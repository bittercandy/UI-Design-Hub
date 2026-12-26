import { useId, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'

const CATEGORIES = [
  { id: 'all', label: '全部问题' },
  { id: 'write', label: '写稿与版本' },
  { id: 'review', label: '审稿与批注' },
  { id: 'account', label: '账号与付款' }
] as const
export type CategoryId = (typeof CATEGORIES)[number]['id']
export type Faq = { id: string; category: Exclude<CategoryId, 'all'>; question: string; answer: string }

export const FAQS: Faq[] = [
  { id: 'offline', category: 'write', question: '断网时写的内容会丢吗？', answer: '不会。改动先存在本机，联网后自动同步。同步完成前不要清除浏览器数据。' },
  { id: 'restore', category: 'write', question: '怎么找回以前的版本？', answer: '打开稿子，点右上角的“版本”，选中一版后点“恢复”。恢复会生成新的一版，后面的版本仍然保留。' },
  { id: 'export', category: 'write', question: '可以导出哪些格式？', answer: '可以导出 Word、PDF 和 Markdown。Word 会保留批注和修订痕迹。' },
  { id: 'assign', category: 'review', question: '怎么把稿子交给指定的人审？', answer: '送审时在“审稿人”里选择同事。没有指定时，稿子会发给栏目的默认审稿人。' },
  { id: 'reject', category: 'review', question: '稿子被退回后去哪里改？', answer: '退回的稿子在“我的稿件”最上方，打开就能看到审稿人的批注。改完后重新送审即可。' },
  { id: 'guest', category: 'review', question: '外部作者能看到批注吗？', answer: '默认看不到。分享链接时打开“允许查看批注”，对方才能看到。' },
  { id: 'code', category: 'account', question: '收不到验证码怎么办？', answer: '先看垃圾邮件箱，再确认邮箱有没有写错。30 秒后可以重新发送。' },
  { id: 'invoice', category: 'account', question: '怎么开发票？', answer: '主编可以在“设置”的“付款”页申请电子发票，一个工作日内发到登记的邮箱。' }
]

const has = (text: string, q: string) => text.toLowerCase().includes(q)
const clean = (query: string) => query.trim().toLowerCase()

/** 同时按分类与关键词过滤，关键词匹配问题和答案 */
export function filterFaqs(category: CategoryId, query: string) {
  const q = clean(query)
  return FAQS.filter(f => (category === 'all' || f.category === category) && (!q || has(f.question, q) || has(f.answer, q)))
}
/** 关键词只出现在答案里时自动展开，否则读者看不出为什么会搜到它 */
export function openForQuery(query: string) {
  const q = clean(query)
  return q ? FAQS.filter(f => !has(f.question, q) && has(f.answer, q)).map(f => f.id) : []
}
export const toggleId = (open: string[], id: string) => open.includes(id) ? open.filter(x => x !== id) : [...open, id]

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const LINK = `cursor-pointer rounded-sm text-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

function Highlight({ text, query }: { text: string; query: string }) {
  const q = clean(query)
  const at = q ? text.toLowerCase().indexOf(q) : -1
  if (at < 0) return text
  return <>{text.slice(0, at)}<mark className="rounded-sm bg-primary px-0.5 text-primary-foreground">{text.slice(at, at + q.length)}</mark>{text.slice(at + q.length)}</>
}

export function FaqHelpCenter({ defaultCategory = 'all', defaultQuery = '', defaultOpen = ['offline'] }: {
  defaultCategory?: CategoryId
  defaultQuery?: string
  defaultOpen?: string[]
}) {
  const id = useId()
  const [category, setCategory] = useState<CategoryId>(defaultCategory)
  const [query, setQuery] = useState(defaultQuery)
  const [open, setOpen] = useState(defaultQuery ? openForQuery(defaultQuery) : defaultOpen)
  const input = useRef<HTMLInputElement>(null)
  const results = filterFaqs(category, query)
  const allOpen = results.every(f => open.includes(f.id))

  const search = (value: string) => { setQuery(value); setOpen(openForQuery(value)) }
  const reset = () => { search(''); setCategory('all'); input.current?.focus() }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="bg-surface-sunken px-5 py-8 @3xl:px-8 @3xl:py-12">
        <h2 id={`${id}-title`} className="text-2xl @3xl:text-3xl" style={HEADING}><label htmlFor={`${id}-search`}>遇到什么问题了？</label></h2>
        <div className="relative mt-4 max-w-2xl">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-icon -translate-y-1/2 text-muted-foreground" />
          <input ref={input} id={`${id}-search`} type="search" value={query} onChange={e => search(e.target.value)} placeholder="例如：验证码、导出、退回"
            className={`h-12 w-full rounded-md border border-input bg-background pr-4 pl-12 text-base text-foreground placeholder:text-muted-foreground ${FOCUS}`} />
        </div>
      </div>

      <div className="flex flex-col gap-6 px-5 py-8 @3xl:flex-row @3xl:gap-10 @3xl:px-8 @3xl:py-10">
        <fieldset className="min-w-0 shrink-0 @3xl:w-48">
          <legend className="sr-only">问题分类</legend>
          <div className="flex flex-wrap gap-1 @3xl:flex-col">
            {CATEGORIES.map(c => (
              <label key={c.id} className="relative flex h-control-md cursor-pointer items-center justify-between gap-3 rounded-md px-3 text-sm transition-colors not-has-checked:hover:bg-accent not-has-checked:hover:text-accent-foreground has-checked:bg-secondary has-checked:font-strong has-checked:text-secondary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring motion-reduce:transition-none max-md:min-h-touch">
                <input type="radio" name={`${id}-category`} value={c.id} checked={category === c.id} onChange={() => setCategory(c.id)} className="absolute inset-0 cursor-pointer opacity-0" />
                {c.label}<span className="font-numeric tabular-nums">{filterFaqs(c.id, query).length}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="min-w-0 max-w-2xl flex-1">
          <div className="flex min-h-8 flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-muted-foreground">{results.length > 0 ? `${results.length} 个问题` : '没有找到相关问题'}</p>
            {results.length > 0 && (
              <button type="button" onClick={() => setOpen(allOpen ? [] : results.map(f => f.id))} className={LINK}>{allOpen ? '全部收起' : '全部展开'}</button>
            )}
          </div>
          {results.length === 0 ? (
            <div className="mt-3 border-y border-border py-8">
              <p className="break-words">{query.trim() ? `没有提到“${query.trim()}”的问题。换个说法，或者看看全部分类。` : '这个分类下还没有问题。'}</p>
              <button type="button" onClick={reset} className={`mt-3 ${LINK}`}>查看全部问题</button>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {results.map(f => {
                const expanded = open.includes(f.id)
                return (
                  <li key={f.id}>
                    <h3>
                      <button type="button" id={`${id}-${f.id}-q`} aria-expanded={expanded} aria-controls={`${id}-${f.id}-a`} onClick={() => setOpen(toggleId(open, f.id))}
                        className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-sm py-4 text-left font-strong hover:text-primary max-md:min-h-touch ${FOCUS}`}>
                        <span className="min-w-0"><Highlight text={f.question} query={query} /></span>
                        <ChevronDown aria-hidden className={`size-icon shrink-0 transition-transform motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                    </h3>
                    <div id={`${id}-${f.id}-a`} hidden={!expanded} className="max-w-prose pr-8 pb-5 text-muted-foreground"><Highlight text={f.answer} query={query} /></div>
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
