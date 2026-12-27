import { useId, useReducer } from 'react'
import { Bookmark, BookOpen, ChevronLeft, ChevronRight, Quote } from 'lucide-react'

export type FontScale = 'sm' | 'base' | 'lg'

export type ArticleSection = {
  id: string
  title: string
  readingMin: number
  paragraphs: string[]
  callout?: { quote: string; source: string }
}

export const ARTICLE_SECTIONS: ArticleSection[] = [
  {
    id: 'why-restraint',
    title: '一、为什么少用一个颜色更难',
    readingMin: 2,
    paragraphs: [
      '在复杂业务后台里，每当产品提出一个新状态，最省事的做法就是再挑一个新色值。半年之后，页面上同时出现七种彼此打架的提示色，用户反而分不清哪一条真正需要立刻处理。',
      '真正稳健的界面系统先把颜色收束到语义角色：背景、正文、次要说明、主操作以及四类状态色。只有当信息层级足够清晰，局部高亮才具备穿透力。'
    ]
  },
  {
    id: 'hierarchy-first',
    title: '二、用字重、间距和边界替代装饰',
    readingMin: 3,
    paragraphs: [
      '排版和留白承担了至少七成的信息分区职责。与其给每张卡片套上不同颜色的渐变边框，不如让标题字号拉开梯度，把关联操作贴近它们所控制的数据。',
      '当同一套界面需要在高对比政务模式和暖纸阅读模式之间自由切换时，依赖结构关系而非装饰阴影的设计几乎不需要任何二次适配。'
    ],
    callout: {
      quote: '克制并不是把界面删到空无一物，而是让屏幕上的每一条线、每一个字重都能解释自己存在的理由。',
      source: '《界面秩序笔记》，第 4 章 · 语义变量实践'
    }
  },
  {
    id: 'motion-respect',
    title: '三、让动效回应操作而非抢占注意力',
    readingMin: 2,
    paragraphs: [
      '用户打开设置页或账单表时，目的是核对数字并完成操作，而不是欣赏卡片依次浮现的入场表演。过渡应当只服务于空间定位，告诉用户刚才的操作改变了哪一块内容。',
      '在系统偏好开启减弱动态效果后，所有位移与过渡都应立刻退化为清晰的状态切换，不留半秒迟滞。'
    ]
  },
  {
    id: 'verification',
    title: '四、把视觉约定写成确定性检查',
    readingMin: 2,
    paragraphs: [
      '写在设计规范文档里的口号很快会被紧急上线冲淡。只有将零裸色、对比度下限、键盘可达性和地标唯一性纳入构建前门禁，跨团队协作才不会随迭代次数漂移。'
    ]
  }
]

const FONT_SCALE_META: Record<FontScale, { label: string; bodyClass: string }> = {
  sm: { label: '紧凑', bodyClass: 'text-sm leading-relaxed' },
  base: { label: '标准', bodyClass: 'text-base leading-relaxed' },
  lg: { label: '舒展', bodyClass: 'text-lg leading-loose' }
}

export type ReaderState = {
  activeId: string
  fontScale: FontScale
  bookmarked: boolean
  notice: string
}

export type ReaderAction =
  | { type: 'section'; id: string }
  | { type: 'step'; delta: 1 | -1 }
  | { type: 'font-scale'; value: FontScale }
  | { type: 'toggle-bookmark' }

export const initialReaderState: ReaderState = {
  activeId: ARTICLE_SECTIONS[0].id,
  fontScale: 'base',
  bookmarked: false,
  notice: ''
}

export function readingProgress(activeId: string) {
  const index = ARTICLE_SECTIONS.findIndex(sec => sec.id === activeId)
  if (index < 0) return 0
  return Math.round(((index + 1) / ARTICLE_SECTIONS.length) * 100)
}

export function readerReducer(s: ReaderState, a: ReaderAction): ReaderState {
  switch (a.type) {
    case 'section': {
      const target = ARTICLE_SECTIONS.find(sec => sec.id === a.id)
      if (!target || s.activeId === a.id) return s
      return { ...s, activeId: a.id, notice: `已跳转至「${target.title}」` }
    }
    case 'step': {
      const idx = ARTICLE_SECTIONS.findIndex(sec => sec.id === s.activeId)
      const nextIdx = Math.min(ARTICLE_SECTIONS.length - 1, Math.max(0, idx + a.delta))
      if (nextIdx === idx) return s
      const target = ARTICLE_SECTIONS[nextIdx]
      return { ...s, activeId: target.id, notice: `当前阅读至「${target.title}」` }
    }
    case 'font-scale':
      return s.fontScale === a.value
        ? s
        : { ...s, fontScale: a.value, notice: `正文字号已切换为「${FONT_SCALE_META[a.value].label}」档位` }
    case 'toggle-bookmark':
      return {
        ...s,
        bookmarked: !s.bookmarked,
        notice: !s.bookmarked ? '已摘录本篇重点引用卡' : '已取消重点引用摘录'
      }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function BlogEditorialReader({ defaultState = initialReaderState }: { defaultState?: ReaderState }) {
  const id = useId()
  const [s, dispatch] = useReducer(readerReducer, defaultState)
  const progress = readingProgress(s.activeId)
  const currentIdx = ARTICLE_SECTIONS.findIndex(sec => sec.id === s.activeId)
  const totalMinutes = ARTICLE_SECTIONS.reduce((sum, sec) => sum + sec.readingMin, 0)

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="border-b border-border bg-surface-sunken px-5 py-3 @3xl:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-strong text-foreground">
              <BookOpen aria-hidden className="size-4 text-primary" />
              深度专栏 · 设计工程
            </span>
            <span>约 {totalMinutes} 分钟读完</span>
            <span className="font-numeric tabular-nums" data-progress-text>阅读进度 {progress}%</span>
          </div>

          <fieldset>
            <legend className="sr-only">正文字号档位</legend>
            <div className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-0.5">
              {(['sm', 'base', 'lg'] as const).map(scale => {
                const checked = s.fontScale === scale
                return (
                  <label
                    key={scale}
                    className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm px-2.5 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                      checked
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-font-scale`}
                      value={scale}
                      checked={checked}
                      onChange={() => dispatch({ type: 'font-scale', value: scale })}
                      className="sr-only"
                    />
                    {FONT_SCALE_META[scale].label}
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>

        <div
          role="progressbar"
          aria-label="文章阅读进度"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-all motion-reduce:transition-none" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="grid grid-cols-1 gap-8 @4xl:grid-cols-12">
          <aside className="@4xl:col-span-4">
            <nav aria-label="文章目录" className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4">
              <p className="px-2 text-xs font-strong text-muted-foreground">章节目录</p>
              <ol className="mt-2.5 flex flex-col gap-1">
                {ARTICLE_SECTIONS.map(sec => {
                  const active = sec.id === s.activeId
                  return (
                    <li key={sec.id}>
                      <button
                        type="button"
                        aria-current={active ? 'true' : undefined}
                        onClick={() => dispatch({ type: 'section', id: sec.id })}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                          active
                            ? 'bg-card font-strong text-card-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                        }`}
                      >
                        <span className="min-w-0 truncate">{sec.title}</span>
                        <span className="shrink-0 font-numeric text-xs tabular-nums">{sec.readingMin}m</span>
                      </button>
                    </li>
                  )
                })}
              </ol>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  aria-disabled={currentIdx <= 0}
                  onClick={() => dispatch({ type: 'step', delta: -1 })}
                  className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-strong text-foreground not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
                >
                  <ChevronLeft aria-hidden className="size-3.5" />
                  上一节
                </button>
                <button
                  type="button"
                  aria-disabled={currentIdx >= ARTICLE_SECTIONS.length - 1}
                  onClick={() => dispatch({ type: 'step', delta: 1 })}
                  className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-strong text-foreground not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
                >
                  下一节
                  <ChevronRight aria-hidden className="size-3.5" />
                </button>
              </div>
            </nav>

            <p role="status" className="mt-3 min-h-5 text-xs text-muted-foreground">
              {s.notice || '点击目录条目或使用上一节/下一节按钮更新当前阅读位置。'}
            </p>
          </aside>

          <article className="min-w-0 @4xl:col-span-8">
            <header className="border-b border-border pb-5">
              <h2 id={`${id}-title`} className="text-2xl @3xl:text-3xl" style={HEADING}>
                设计系统里的克制：为什么少用一个颜色更难
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                作者：许禾 · 发布于 <time dateTime="2026-12-20">2026 年 12 月 20 日</time>
              </p>
            </header>

            <div className={`mt-6 flex max-w-prose flex-col gap-8 ${FONT_SCALE_META[s.fontScale].bodyClass}`} data-font-scale={s.fontScale}>
              {ARTICLE_SECTIONS.map(sec => {
                const active = sec.id === s.activeId
                return (
                  <div
                    key={sec.id}
                    data-chapter={sec.id}
                    className={`rounded-lg border-l-2 pl-4 transition-colors motion-reduce:transition-none ${
                      active ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <h3 className="text-xl text-foreground" style={HEADING}>{sec.title}</h3>
                    <div className="mt-3 flex flex-col gap-3 text-foreground">
                      {sec.paragraphs.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>

                    {sec.callout && (
                      <figure className="mt-5 rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground">
                        <div className="flex items-start justify-between gap-3">
                          <Quote aria-hidden className="size-5 shrink-0 text-primary" />
                          <button
                            type="button"
                            aria-pressed={s.bookmarked}
                            onClick={() => dispatch({ type: 'toggle-bookmark' })}
                            className={`inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-md border border-input px-2.5 text-xs font-strong transition-colors hover:bg-accent hover:text-accent-foreground aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-secondary-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                          >
                            <Bookmark aria-hidden className={`size-3.5 ${s.bookmarked ? 'fill-current' : ''}`} />
                            {s.bookmarked ? '已摘录' : '摘录引用'}
                          </button>
                        </div>
                        <blockquote className="mt-3 text-base font-strong text-foreground">
                          “{sec.callout.quote}”
                        </blockquote>
                        <figcaption className="mt-2 text-xs text-muted-foreground">{sec.callout.source}</figcaption>
                      </figure>
                    )}
                  </div>
                )
              })}
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
