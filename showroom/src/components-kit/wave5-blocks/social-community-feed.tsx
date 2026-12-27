import { useId, useReducer, type FormEvent } from 'react'
import { Bird, Bookmark, CircleAlert, Heart, MapPin, MessageCircle } from 'lucide-react'

export type Topic = 'sighting' | 'identify' | 'gear'
export type FeedSort = 'hot' | 'latest'

export type FeedComment = { id: string; author: string; body: string; time: string }

export type FeedPost = {
  id: string
  author: string
  topic: Topic
  minutesAgo: number
  body: string
  sighting?: { species: string; count: number; place: string }
  likes: number
  liked: boolean
  saved: boolean
  comments: FeedComment[]
}

export const TOPICS: Record<Topic, string> = { sighting: '目击记录', identify: '求鉴定', gear: '装备' }
export const POST_LIMIT = 280
export const COMMENT_LIMIT = 140
const ME = '许望舒'

export const INITIAL_POSTS: FeedPost[] = [
  {
    id: 'post-1',
    author: '郑未央',
    topic: 'sighting',
    minutesAgo: 25,
    body: '南岸芦苇荡今早来了一小群震旦鸦雀，一直在剥芦苇杆找虫吃，叫声很密。它们不太怕人，但请留在栈道上看，别踩进苇丛。',
    sighting: { species: '震旦鸦雀', count: 7, place: '南岸湿地三号栈道' },
    likes: 46,
    liked: false,
    saved: false,
    comments: [
      { id: 'post-1-c1', author: '何立夏', body: '上周六我在同一段只数到四只，看来在聚群了。', time: '18 分钟前' },
      { id: 'post-1-c2', author: '唐一苇', body: '请问几点到的？想明早去碰碰运气。', time: '9 分钟前' }
    ]
  },
  {
    id: 'post-2',
    author: '何立夏',
    topic: 'identify',
    minutesAgo: 8,
    body: '小区水池边的柳莺，眉纹偏黄，翅上能看到两道翼斑，一直在抖翅膀。是黄腰柳莺还是黄眉柳莺？没拍到腰部。',
    likes: 5,
    liked: false,
    saved: false,
    comments: []
  },
  {
    id: 'post-3',
    author: '唐一苇',
    topic: 'sighting',
    minutesAgo: 190,
    body: '水库北侧的普通秋沙鸭比去年早到了十一天。雄鸟已经换好繁殖羽，逆光下头部的绿色特别明显。',
    sighting: { species: '普通秋沙鸭', count: 32, place: '青石水库北岸' },
    likes: 88,
    liked: true,
    saved: true,
    comments: [{ id: 'post-3-c1', author: '郑未央', body: '已经补进越冬水鸟的统计表，谢谢记录。', time: '2 小时前' }]
  },
  {
    id: 'post-4',
    author: '沈既白',
    topic: 'gear',
    minutesAgo: 65,
    body: '第一副望远镜买 8 倍就够了。10 倍手抖更明显，视野也窄，在林子里追小鸟反而容易跟丢。预算多的话先花在镀膜上。',
    likes: 31,
    liked: false,
    saved: false,
    comments: [{ id: 'post-4-c1', author: '许望舒', body: '同意，8×32 背一整天也不累。', time: '40 分钟前' }]
  }
]

export type FeedState = {
  posts: FeedPost[]
  sort: FeedSort
  topic: 'all' | Topic
  savedOnly: boolean
  draft: string
  draftTopic: Topic
  draftError: string
  openIds: string[]
  commentDrafts: Record<string, string>
  commentError: string
  created: number
  notice: string
}

export type FeedAction =
  | { type: 'sort'; value: FeedSort }
  | { type: 'topic'; value: 'all' | Topic }
  | { type: 'saved-only' }
  | { type: 'draft'; value: string }
  | { type: 'draft-topic'; value: Topic }
  | { type: 'publish' }
  | { type: 'like'; id: string }
  | { type: 'save'; id: string }
  | { type: 'toggle-comments'; id: string }
  | { type: 'draft-comment'; id: string; value: string }
  | { type: 'comment'; id: string }

export const initialFeedState: FeedState = {
  posts: INITIAL_POSTS,
  sort: 'hot',
  topic: 'all',
  savedOnly: false,
  draft: '',
  draftTopic: 'sighting',
  draftError: '',
  openIds: ['post-1'],
  commentDrafts: {},
  commentError: '',
  created: 0,
  notice: ''
}

/** 热度 = 点赞 + 3 倍评论，按发布时长（小时）衰减。 */
export const heat = (p: FeedPost) => (p.likes + p.comments.length * 3) / (p.minutesAgo / 60 + 2) ** 1.2

export function visiblePosts(s: Pick<FeedState, 'posts' | 'sort' | 'topic' | 'savedOnly'>) {
  return s.posts
    .filter(p => (s.topic === 'all' || p.topic === s.topic) && (!s.savedOnly || p.saved))
    .toSorted((a, b) => (s.sort === 'latest' ? a.minutesAgo - b.minutesAgo : heat(b) - heat(a)))
}

export function formatAgo(minutes: number) {
  if (minutes < 1) return '刚刚'
  return minutes < 60 ? `${minutes} 分钟前` : `${Math.floor(minutes / 60)} 小时前`
}

export function feedReducer(s: FeedState, a: FeedAction): FeedState {
  const patch = (id: string, fn: (p: FeedPost) => FeedPost) => s.posts.map(p => (p.id === id ? fn(p) : p))
  switch (a.type) {
    case 'sort':
      return { ...s, sort: a.value, notice: '' }
    case 'topic':
      return { ...s, topic: a.value, notice: '' }
    case 'saved-only':
      return { ...s, savedOnly: !s.savedOnly, notice: '' }
    case 'draft':
      return { ...s, draft: a.value, draftError: '' }
    case 'draft-topic':
      return { ...s, draftTopic: a.value }
    case 'publish': {
      const body = s.draft.trim()
      if (!body) return { ...s, draftError: '写点内容再发布' }
      if (body.length > POST_LIMIT) return { ...s, draftError: `超出 ${body.length - POST_LIMIT} 个字，请精简后再发布` }
      const created = s.created + 1
      const post: FeedPost = { id: `mine-${created}`, author: ME, topic: s.draftTopic, minutesAgo: 0, body, likes: 0, liked: false, saved: false, comments: [] }
      // 新动态没有热度，切到“最新”并清除筛选，保证作者能立刻看到自己的内容
      return { ...s, posts: [post, ...s.posts], created, sort: 'latest', topic: 'all', savedOnly: false, draft: '', draftError: '', notice: '已发布，动态按最新排序' }
    }
    case 'like':
      return { ...s, posts: patch(a.id, p => ({ ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) })) }
    case 'save': {
      const target = s.posts.find(p => p.id === a.id)
      if (!target) return s
      return { ...s, posts: patch(a.id, p => ({ ...p, saved: !p.saved })), notice: target.saved ? '已取消收藏' : '已收藏' }
    }
    case 'toggle-comments':
      return { ...s, openIds: s.openIds.includes(a.id) ? s.openIds.filter(i => i !== a.id) : [...s.openIds, a.id], commentError: '' }
    case 'draft-comment':
      return { ...s, commentDrafts: { ...s.commentDrafts, [a.id]: a.value }, commentError: '' }
    case 'comment': {
      const body = (s.commentDrafts[a.id] ?? '').trim()
      if (!body) return { ...s, commentError: a.id }
      return {
        ...s,
        posts: patch(a.id, p => ({ ...p, comments: [...p.comments, { id: `${p.id}-c${p.comments.length + 1}`, author: ME, body, time: '刚刚' }] })),
        commentDrafts: { ...s.commentDrafts, [a.id]: '' },
        commentError: '',
        notice: '评论已发布'
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const ACTION = `inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`

function Avatar({ name, small }: { name: string; small?: boolean }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-secondary font-strong text-secondary-foreground ${small ? 'size-7 text-xs' : 'size-10 text-base'}`}>
      {name.slice(0, 1)}
    </span>
  )
}

export function SocialCommunityFeed({ defaultState = initialFeedState }: { defaultState?: FeedState }) {
  const id = useId()
  const [s, dispatch] = useReducer(feedReducer, defaultState)
  const posts = visiblePosts(s)
  const remaining = POST_LIMIT - s.draft.trim().length
  const species = [...new Map(s.posts.flatMap(p => (p.sighting ? [[p.sighting.species, p.sighting] as const] : []))).values()]
  const savedCount = s.posts.filter(p => p.saved).length

  const publish = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'publish' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-5 py-8 @3xl:px-8">
        <h2 id={`${id}-title`} className="flex items-center gap-2.5 text-2xl" style={HEADING}>
          <Bird aria-hidden strokeWidth={1.5} className="size-7 text-brand" />
          城市观鸟社区
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-x-12 gap-y-7 @4xl:grid-cols-12">
          <div className="min-w-0 @4xl:col-span-8">
            <form noValidate onSubmit={publish} className="flex gap-3">
              <Avatar name={ME} />
              <div className="min-w-0 flex-1">
                <label htmlFor={`${id}-draft`} className="sr-only">动态内容</label>
                <textarea
                  id={`${id}-draft`}
                  rows={3}
                  value={s.draft}
                  onChange={e => dispatch({ type: 'draft', value: e.target.value })}
                  placeholder="今天看到了什么鸟？在哪里？"
                  aria-invalid={!!s.draftError || remaining < 0}
                  aria-describedby={`${id}-draft-hint`}
                  className={`w-full resize-y rounded-lg border border-input bg-background px-4 py-3 text-base text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive ${FOCUS}`}
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">发到</span>
                    <select value={s.draftTopic} onChange={e => dispatch({ type: 'draft-topic', value: e.target.value as Topic })} className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-2 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}>
                      {(Object.keys(TOPICS) as Topic[]).map(t => <option key={t} value={t}>{TOPICS[t]}</option>)}
                    </select>
                  </label>
                  <div className="flex items-center gap-3">
                    <span id={`${id}-draft-hint`} className={`font-numeric text-sm tabular-nums ${remaining < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                      {remaining < 0 ? `超出 ${-remaining} 字` : `还可输入 ${remaining} 字`}
                    </span>
                    <button type="submit" className={`h-control-md cursor-pointer rounded-full bg-primary px-5 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                      发布
                    </button>
                  </div>
                </div>
                {s.draftError && (
                  <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-destructive">
                    <CircleAlert aria-hidden className="size-4 shrink-0" />
                    {s.draftError}
                  </p>
                )}
              </div>
            </form>

            <div className="mt-7 flex flex-wrap items-end justify-between gap-3 border-b border-border">
              <fieldset className="flex gap-5">
                <legend className="sr-only">动态排序</legend>
                {([['hot', '热门'], ['latest', '最新']] as const).map(([value, label]) => (
                  <label
                    key={value}
                    className={`-mb-px inline-flex h-control-lg cursor-pointer items-center border-b-2 px-1 text-base transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN} ${
                      s.sort === value ? 'border-primary font-strong text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <input type="radio" name={`${id}-sort`} value={value} checked={s.sort === value} onChange={() => dispatch({ type: 'sort', value })} className="sr-only" />
                    {label}
                  </label>
                ))}
              </fieldset>
              <p role="status" className="pb-2 text-sm text-muted-foreground">{s.notice}</p>
            </div>

            {posts.length === 0 ? (
              <div className="py-12">
                <p className="text-lg" style={HEADING}>{s.savedOnly ? '这里还没有收藏的动态' : '这个话题还没有动态'}</p>
                <p className="mt-1 text-sm text-muted-foreground">{s.savedOnly ? '点动态下方的“收藏”，之后就能在这里找到。' : '发布第一条动态，开始讨论。'}</p>
              </div>
            ) : (
              <ol aria-label="社区动态" className="divide-y divide-border">
                {posts.map(p => {
                  const open = s.openIds.includes(p.id)
                  const errored = s.commentError === p.id
                  return (
                    <li key={p.id}>
                      <article data-post={p.id} aria-labelledby={`${id}-${p.id}-by`} className="flex gap-3 py-6">
                        <Avatar name={p.author} />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                            <span id={`${id}-${p.id}-by`} className="text-base font-strong">{p.author}</span>
                            <span className="text-muted-foreground">{formatAgo(p.minutesAgo)}发到{TOPICS[p.topic]}</span>
                          </p>
                          <p className="mt-1.5 max-w-prose text-base break-words whitespace-pre-wrap">{p.body}</p>

                          {p.sighting && (
                            <dl data-sighting={p.sighting.species} className="mt-4 flex max-w-prose flex-wrap items-end justify-between gap-x-6 gap-y-2 border-l-4 border-brand bg-surface-sunken px-4 py-3">
                              <div>
                                <dt className="text-xs text-muted-foreground">鸟种</dt>
                                <dd className="text-xl" style={HEADING}>{p.sighting.species}</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-muted-foreground">数量</dt>
                                <dd className="font-numeric text-xl tabular-nums">{p.sighting.count} 只</dd>
                              </div>
                              <div>
                                <dt className="text-xs text-muted-foreground">地点</dt>
                                <dd className="flex items-center gap-1 text-sm"><MapPin aria-hidden className="size-4" />{p.sighting.place}</dd>
                              </div>
                            </dl>
                          )}

                          <div className="mt-3 -ml-3 flex flex-wrap gap-1">
                            <button type="button" aria-pressed={p.liked} onClick={() => dispatch({ type: 'like', id: p.id })} className={`${ACTION} ${p.liked ? 'font-strong text-foreground' : 'text-muted-foreground'}`}>
                              <Heart aria-hidden className={`size-4 ${p.liked ? 'fill-destructive text-destructive' : ''}`} />
                              <span>赞 <span className="font-numeric tabular-nums">{p.likes}</span></span>
                            </button>
                            <button type="button" aria-expanded={open} aria-controls={open ? `${id}-${p.id}-comments` : undefined} onClick={() => dispatch({ type: 'toggle-comments', id: p.id })} className={`${ACTION} ${open ? 'font-strong text-foreground' : 'text-muted-foreground'}`}>
                              <MessageCircle aria-hidden className="size-4" />
                              <span>评论 <span className="font-numeric tabular-nums">{p.comments.length}</span></span>
                            </button>
                            <button type="button" aria-pressed={p.saved} onClick={() => dispatch({ type: 'save', id: p.id })} className={`${ACTION} ${p.saved ? 'font-strong text-foreground' : 'text-muted-foreground'}`}>
                              <Bookmark aria-hidden className={`size-4 ${p.saved ? 'fill-primary text-primary' : ''}`} />
                              收藏
                            </button>
                          </div>

                          {open && (
                            <div id={`${id}-${p.id}-comments`} className="mt-3">
                              {p.comments.length > 0 && (
                                <ul aria-label={`${p.author}动态的评论`} className="flex flex-col gap-4">
                                  {p.comments.map(c => (
                                    <li key={c.id} className="flex gap-2.5 text-sm">
                                      <Avatar name={c.author} small />
                                      <div className="min-w-0">
                                        <p><span className="font-strong">{c.author}</span> <span className="text-muted-foreground">{c.time}</span></p>
                                        <p className="mt-0.5 break-words">{c.body}</p>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <form
                                noValidate
                                onSubmit={e => {
                                  e.preventDefault()
                                  dispatch({ type: 'comment', id: p.id })
                                }}
                                className="mt-4 flex gap-2"
                              >
                                <label htmlFor={`${id}-${p.id}-reply`} className="sr-only">评论{p.author}的动态</label>
                                <input
                                  id={`${id}-${p.id}-reply`}
                                  type="text"
                                  maxLength={COMMENT_LIMIT}
                                  value={s.commentDrafts[p.id] ?? ''}
                                  onChange={e => dispatch({ type: 'draft-comment', id: p.id, value: e.target.value })}
                                  placeholder={p.comments.length > 0 ? '写评论' : '还没有评论，来说第一句'}
                                  aria-invalid={errored}
                                  aria-describedby={errored ? `${id}-${p.id}-error` : undefined}
                                  className={`h-control-md min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
                                />
                                <button type="submit" className={`h-control-md shrink-0 cursor-pointer rounded-full border border-input bg-background px-4 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                                  评论
                                </button>
                              </form>
                              {errored && <p id={`${id}-${p.id}-error`} role="alert" className="mt-1.5 text-sm text-destructive">写点内容再评论</p>}
                            </div>
                          )}
                        </div>
                      </article>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          <aside aria-label="筛选与近期鸟种" className="flex flex-col gap-8 @max-4xl:order-first @4xl:col-span-4">
            <fieldset>
              <legend className="text-base" style={HEADING}>话题</legend>
              <div className="mt-2 flex flex-wrap gap-1 @4xl:flex-col">
                {(['all', ...Object.keys(TOPICS)] as ('all' | Topic)[]).map(t => (
                  <label
                    key={t}
                    className={`flex h-control-md cursor-pointer items-center justify-between gap-3 rounded-md px-3 text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN} ${
                      s.topic === t ? 'bg-secondary font-strong text-secondary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <span>
                      <input type="radio" name={`${id}-topic`} value={t} checked={s.topic === t} onChange={() => dispatch({ type: 'topic', value: t })} className="sr-only" />
                      {t === 'all' ? '全部动态' : TOPICS[t]}
                    </span>
                    <span className="font-numeric tabular-nums">{t === 'all' ? s.posts.length : s.posts.filter(p => p.topic === t).length}</span>
                  </label>
                ))}
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 px-3 text-sm max-md:min-h-touch">
                <input type="checkbox" checked={s.savedOnly} onChange={() => dispatch({ type: 'saved-only' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
                只看我的收藏（{savedCount}）
              </label>
            </fieldset>
            <div className="@max-4xl:hidden">
              <h3 className="text-base" style={HEADING}>今日记录到的鸟种</h3>
              <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
                {species.map(x => (
                  <li key={x.species} className="flex items-baseline justify-between gap-3 px-3 py-2.5">
                    <span>{x.species}<span className="block text-muted-foreground">{x.place}</span></span>
                    <span className="shrink-0 font-numeric tabular-nums">{x.count} 只</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
