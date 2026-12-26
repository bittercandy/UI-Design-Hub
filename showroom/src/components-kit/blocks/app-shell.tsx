import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { ChevronRight, FileText, Menu, MessageSquareText, PanelLeftClose, PanelLeftOpen, Users, X } from 'lucide-react'

export type ShellPage = 'docs' | 'review' | 'members'

const PAGES = [
  { id: 'docs', label: '文稿', icon: FileText },
  { id: 'review', label: '审阅', icon: MessageSquareText },
  { id: 'members', label: '成员', icon: Users }
] as const
const DOCS = [
  { title: '早市', author: '林知夏', edited: '今天 09:20', excerpt: '老城的早市天没亮就开张，第一盏灯总是陈师傅的豆腐摊。' },
  { title: '老城改造采访提纲', author: '周牧', edited: '昨天 17:45', excerpt: '先问住了三十年以上的住户：哪一处变化最先被注意到？' },
  { title: '读者来信选编', author: '许禾', edited: '12 月 22 日', excerpt: '本期收到来信 46 封，选登 5 封，按收信日期排列。' }
]
const REVIEWS = [
  { title: '春季选题会纪要', from: '周牧' },
  { title: '夏季刊封面文案', from: '许禾' }
]
const MEMBERS = [
  { name: '林知夏', role: '主编' },
  { name: '周牧', role: '记者' },
  { name: '许禾', role: '编辑' }
]

/** 面包屑：最后一项是当前页，其余可点击返回 */
export function crumbsFor(page: ShellPage, doc: string | null) {
  const label = PAGES.find(p => p.id === page)!.label
  return doc && page === 'docs' ? ['编辑部', label, doc] : ['编辑部', label]
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const ICON_BUTTON = `inline-flex size-control-md shrink-0 cursor-pointer items-center justify-center rounded-md max-md:min-h-touch max-md:min-w-touch ${FOCUS}`
const ROW = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function AppShell({ defaultPage = 'docs', defaultDoc = null, defaultCollapsed = false }: {
  defaultPage?: ShellPage
  defaultDoc?: string | null
  defaultCollapsed?: boolean
}) {
  const id = useId()
  const [page, setPage] = useState<ShellPage>(defaultPage)
  const [doc, setDoc] = useState(defaultDoc)
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const [menuOpen, setMenuOpen] = useState(false)
  const [reviews, setReviews] = useState(REVIEWS)
  const main = useRef<HTMLDivElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const nav = useRef<HTMLElement>(null)
  const shownDoc = useRef(doc)
  const crumbs = crumbsFor(page, doc)
  const current = DOCS.find(d => d.title === doc)

  // 打开或关闭文稿时，触发按钮会被移除，把焦点接到正文
  useEffect(() => {
    if (shownDoc.current === doc) return
    shownDoc.current = doc
    main.current?.focus({ preventScroll: true })
  }, [doc])
  // 窄屏导航在 DOM 中位于菜单按钮之前，展开时直接把焦点送进去
  useEffect(() => { if (menuOpen) nav.current?.querySelector('button')?.focus({ preventScroll: true }) }, [menuOpen])

  const go = (next: ShellPage) => {
    setPage(next)
    setDoc(null)
    if (menuOpen) { setMenuOpen(false); main.current?.focus({ preventScroll: true }) }
  }
  const skip = (e: MouseEvent) => { e.preventDefault(); main.current?.focus() }
  const closeOnEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !menuOpen) return
    setMenuOpen(false)
    menuButton.current?.focus()
  }

  return (
    <div className="@container relative overflow-hidden bg-background text-foreground" onKeyDown={closeOnEscape}>
      <a href={`#${id}-main`} onClick={skip}
        className="sr-only rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10">
        跳到正文
      </a>
      <div className="flex min-h-128 flex-col @3xl:flex-row">
        <aside id={`${id}-sidebar`}
          className={`shrink-0 flex-col border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-(--base-duration-enter) motion-reduce:transition-none @3xl:order-none @3xl:flex @3xl:border-r ${menuOpen ? 'order-2 flex border-b' : 'hidden'} ${collapsed ? '@3xl:w-18' : '@3xl:w-60'}`}>
          <div className={`hidden h-16 items-center gap-2 px-3 @3xl:flex ${collapsed ? 'justify-center' : 'justify-between'}`}>
            {!collapsed && <span className="truncate pl-2 text-lg" style={HEADING}>稿库</span>}
            <button type="button" aria-expanded={!collapsed} aria-controls={`${id}-nav`} onClick={() => setCollapsed(!collapsed)}
              className={`${ICON_BUTTON} hover:bg-sidebar-accent hover:text-sidebar-accent-foreground`}>
              {collapsed ? <PanelLeftOpen aria-hidden className="size-icon" /> : <PanelLeftClose aria-hidden className="size-icon" />}
              <span className="sr-only">{collapsed ? '展开侧栏' : '收起侧栏'}</span>
            </button>
          </div>
          <nav ref={nav} id={`${id}-nav`} aria-label="工作区" className="p-3 @3xl:pt-1">
            <ul className="flex flex-col gap-1">
              {PAGES.map(({ id: key, label, icon: Icon }) => {
                const count = key === 'review' ? reviews.length : 0
                return (
                  <li key={key}>
                    <button type="button" aria-current={page === key ? 'page' : undefined} title={collapsed ? label : undefined} onClick={() => go(key)}
                      className={`relative flex h-control-md w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left max-md:min-h-touch ${FOCUS} ${collapsed ? '@3xl:justify-center @3xl:px-0' : ''} ${page === key
                        ? 'bg-sidebar-primary font-strong text-sidebar-primary-foreground'
                        : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}>
                      <Icon aria-hidden className="size-icon shrink-0" />
                      <span className={collapsed ? '@3xl:sr-only' : ''}>{label}</span>
                      {count > 0 && (
                        <span className={`ml-auto font-numeric text-sm tabular-nums ${collapsed ? '@3xl:absolute @3xl:top-0 @3xl:right-1.5 @3xl:text-xs' : ''}`}>
                          {count}<span className="sr-only"> 篇待审</span>
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>
        </aside>

        <div className="contents min-w-0 flex-1 flex-col @3xl:flex">
          <header className="order-1 flex h-16 shrink-0 items-center gap-2 border-b border-border px-3 @3xl:order-none @3xl:px-6">
            <button ref={menuButton} type="button" aria-expanded={menuOpen} aria-controls={`${id}-sidebar`} onClick={() => setMenuOpen(!menuOpen)}
              className={`${ICON_BUTTON} hover:bg-accent hover:text-accent-foreground @3xl:hidden`}>
              {menuOpen ? <X aria-hidden className="size-icon" /> : <Menu aria-hidden className="size-icon" />}
              <span className="sr-only">{menuOpen ? '关闭导航' : '打开导航'}</span>
            </button>
            <nav aria-label="面包屑" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-1.5 text-sm">
                {crumbs.map((c, i) => {
                  const last = i === crumbs.length - 1
                  return (
                    <li key={c} className={`flex items-center gap-1.5 ${last ? 'min-w-0' : 'shrink-0'}`}>
                      {i > 0 && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
                      {last
                        ? <span aria-current="page" className="truncate font-strong">{c}</span>
                        : <button type="button" onClick={() => go(i === 0 ? 'docs' : page)}
                            className={`cursor-pointer rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline max-md:min-h-touch ${FOCUS}`}>{c}</button>}
                    </li>
                  )
                })}
              </ol>
            </nav>
          </header>

          {/* 嵌入画廊时使用命名区域。独立作为整页时，可将此 div 换为唯一的 <main>，移除 role 和示例标签，保留跳转目标并将 ref 类型改为 HTMLElement。 */}
          <div role="region" aria-label="示例主内容区" ref={main} id={`${id}-main`} tabIndex={-1} className="order-3 flex-1 px-5 py-6 outline-none @3xl:order-none @3xl:px-8 @3xl:py-8">
            <h1 className="text-2xl" style={HEADING}>{crumbs[crumbs.length - 1]}</h1>

            {page === 'docs' && !current && (
              <ul className="mt-5 divide-y divide-border border-y border-border">
                {DOCS.map(d => (
                  <li key={d.title} className="relative hover:bg-accent">
                    <div className={ROW}>
                      <button type="button" onClick={() => setDoc(d.title)}
                        className={`cursor-pointer rounded-sm text-left font-strong after:absolute after:inset-0 max-md:min-h-touch ${FOCUS}`}>{d.title}</button>
                      <span className="text-sm text-muted-foreground">{d.author}，{d.edited}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {page === 'docs' && current && (
              <article className="mt-2 max-w-prose">
                <p className="text-sm text-muted-foreground">{current.author}，{current.edited}</p>
                <p className="mt-6 text-lg leading-loose">{current.excerpt}</p>
                <button type="button" onClick={() => setDoc(null)}
                  className={`mt-6 inline-flex h-control-md cursor-pointer items-center rounded-md border border-input px-4 text-sm font-strong hover:bg-accent hover:text-accent-foreground max-md:min-h-touch ${FOCUS}`}>
                  返回文稿列表
                </button>
              </article>
            )}

            {page === 'review' && (
              <>
                <p className="mt-1 text-muted-foreground" role="status">{reviews.length > 0 ? `还有 ${reviews.length} 篇等你审阅` : '都审完了，新的送审稿会出现在这里。'}</p>
                {reviews.length > 0 && (
                  <ul className="mt-5 divide-y divide-border border-y border-border">
                    {reviews.map(r => (
                      <li key={r.title} className={ROW}>
                        <span><span className="font-strong">{r.title}</span><span className="ml-3 text-sm text-muted-foreground">{r.from}送审</span></span>
                        <button type="button" onClick={() => { setReviews(list => list.filter(x => x !== r)); main.current?.focus({ preventScroll: true }) }}
                          className={`inline-flex h-control-sm cursor-pointer items-center rounded-md bg-primary px-3 text-sm font-strong text-primary-foreground hover:bg-primary/88 max-md:min-h-touch ${FOCUS}`}>
                          通过<span className="sr-only">《{r.title}》</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}

            {page === 'members' && (
              <ul className="mt-5 divide-y divide-border border-y border-border">
                {MEMBERS.map(m => <li key={m.name} className={ROW}><span className="font-strong">{m.name}</span><span className="text-sm text-muted-foreground">{m.role}</span></li>)}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
