import { useEffect, useId, useReducer, useRef, type FormEvent, type KeyboardEvent } from 'react'
import { Check, CircleAlert, Clock, Flame, Pause, Play, RotateCcw } from 'lucide-react'

export type LearnTab = 'handout' | 'notes' | 'questions'

export type Cue = { at: number; text: string }

export type Lesson = {
  id: string
  title: string
  duration: number
  cues: Cue[]
  handout: { heading: string; body: string }[]
}

export type CourseChapter = { id: string; title: string; lessons: Lesson[] }

export type LessonNote = { id: string; lessonId: string; at: number; body: string }
export type LessonQuestion = { id: string; lessonId: string; author: string; body: string; answer?: string }

export const COURSE: CourseChapter[] = [
  {
    id: 'ch-1',
    title: '准备暗房',
    lessons: [
      {
        id: 'light',
        title: '怎样算“足够黑”',
        duration: 260,
        cues: [
          { at: 0, text: '关灯后等五分钟，让眼睛适应黑暗。' },
          { at: 70, text: '举起一张白纸，看不见它，才算足够黑。' },
          { at: 170, text: '门缝和插座指示灯，是最常见的漏光点。' }
        ],
        handout: [
          { heading: '五分钟测试', body: '眼睛适应黑暗需要时间。刚关灯时觉得很黑，五分钟后往往会发现门缝透光，所以不要急着打开胶卷。' },
          { heading: '没有暗房怎么办', body: '用暗袋装片即可。装片前把片芯、片轴、剪刀和显影罐全部放进去，拉好两层拉链再伸手。' }
        ]
      },
      {
        id: 'chemistry',
        title: '三种药液各做什么',
        duration: 320,
        cues: [
          { at: 0, text: '显影液把曝过光的银盐变成黑色的银。' },
          { at: 110, text: '停显液让显影立刻停下来。' },
          { at: 210, text: '定影液洗掉没曝光的银盐，底片从此不怕光。' }
        ],
        handout: [
          { heading: '顺序不能换', body: '显影、停显、定影。定影液哪怕只有几滴混进显影液，整瓶显影液也会失效，所以量杯要分开并贴上标签。' }
        ]
      }
    ]
  },
  {
    id: 'ch-2',
    title: '冲洗第一卷',
    lessons: [
      {
        id: 'develop',
        title: '显影：时间、温度与搅动',
        duration: 380,
        cues: [
          { at: 0, text: '先量温度。20 度，是所有时间表的起点。' },
          { at: 90, text: '倒入药液，立刻计时，前 30 秒连续翻转。' },
          { at: 200, text: '之后每分钟翻转四次，动作慢而稳。' },
          { at: 310, text: '最后 15 秒开始倒出，让时间刚好走完。' }
        ],
        handout: [
          { heading: '温度每高 1 度，时间约减一成', body: '以 D-76 原液冲洗 ISO 400 胶卷为例，20 度约需 9 分 45 秒，22 度约需 8 分钟。低于 18 度时显影不充分，不建议使用。' },
          { heading: '搅动决定反差', body: '翻转太猛，高光会过密；翻转太少，药液在表面停滞，底片会出现条痕。每次翻转后把罐底在桌面轻敲一下，赶走气泡。' },
          { heading: '记下这一卷', body: '写下胶卷型号、药液、温度和时间。下一卷想要更亮或更柔，就从这张记录上改一个变量。' }
        ]
      },
      {
        id: 'fix-wash',
        title: '定影与水洗',
        duration: 290,
        cues: [
          { at: 0, text: '定影五分钟，前三十秒连续翻转。' },
          { at: 120, text: '底片还发乳白，就是定影不够，倒回去继续。' },
          { at: 200, text: '水洗十分钟，最后一遍加一滴润湿剂。' }
        ],
        handout: [
          { heading: '怎样判断定影完成', body: '把片头丢进定影液，记下它完全变透明的时间，定影总时长取这个时间的两倍。' }
        ]
      }
    ]
  },
  {
    id: 'ch-3',
    title: '看懂底片',
    lessons: [
      {
        id: 'read-negative',
        title: '曝光问题还是显影问题',
        duration: 340,
        cues: [
          { at: 0, text: '先看片边的编号，它只受显影影响。' },
          { at: 130, text: '编号清楚、画面很淡，是拍摄时曝光不足。' },
          { at: 240, text: '编号也淡，就是显影不够。' }
        ],
        handout: [
          { heading: '用片边编号做参照', body: '片边编号由工厂曝光，与你的相机无关。它的深浅只反映显影，是区分两类问题最可靠的依据。' }
        ]
      }
    ]
  }
]

export const LESSONS = COURSE.flatMap(c => c.lessons)

export type PlayerState = {
  lessonId: string
  position: number
  playing: boolean
  done: string[]
  streak: number
  checkedInToday: boolean
  tab: LearnTab
  notes: LessonNote[]
  noteDraft: string
  noteError: string
  questions: LessonQuestion[]
  questionDraft: string
  questionError: string
  created: number
  notice: string
}

export type PlayerAction =
  | { type: 'open'; id: string }
  | { type: 'toggle-play' }
  | { type: 'tick' }
  | { type: 'seek'; at: number }
  | { type: 'tab'; value: LearnTab }
  | { type: 'draft-note'; value: string }
  | { type: 'save-note' }
  | { type: 'draft-question'; value: string }
  | { type: 'ask' }
  | { type: 'complete' }

export const initialPlayerState: PlayerState = {
  lessonId: 'develop',
  position: 96,
  playing: false,
  done: ['light', 'chemistry'],
  streak: 6,
  checkedInToday: false,
  tab: 'handout',
  notes: [{ id: 'note-0', lessonId: 'develop', at: 42, body: '水浴比等药液自然回温快得多，盆里放 20 度的水。' }],
  noteDraft: '',
  noteError: '',
  questions: [
    { id: 'q-0', lessonId: 'develop', author: '贺清川', body: '家里自来水只有 14 度，直接延长时间可以吗？', answer: '不建议。18 度以下显影剂活性下降很快，时间表不再准确。用热水兑到 20 度再开始。' }
  ],
  questionDraft: '',
  questionError: '',
  created: 0,
  notice: ''
}

export const findLesson = (id: string) => LESSONS.find(l => l.id === id) ?? LESSONS[0]
export const formatClock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
export const cueAt = (lesson: Lesson, position: number) => lesson.cues.findLast(c => c.at <= position) ?? lesson.cues[0]
export const coursePercent = (done: string[]) => Math.round((LESSONS.filter(l => done.includes(l.id)).length / LESSONS.length) * 100)

export function playerReducer(s: PlayerState, a: PlayerAction): PlayerState {
  const lesson = findLesson(s.lessonId)
  switch (a.type) {
    case 'open':
      return a.id === s.lessonId || !LESSONS.some(l => l.id === a.id)
        ? s
        : { ...s, lessonId: a.id, position: 0, playing: false, noteDraft: '', noteError: '', questionDraft: '', questionError: '', notice: '' }
    case 'toggle-play': {
      const ended = s.position >= lesson.duration
      return { ...s, playing: !s.playing, position: !s.playing && ended ? 0 : s.position }
    }
    case 'tick': {
      if (!s.playing) return s
      const position = Math.min(lesson.duration, s.position + 1)
      return { ...s, position, playing: position < lesson.duration }
    }
    case 'seek':
      return { ...s, position: Math.min(lesson.duration, Math.max(0, a.at)) }
    case 'tab':
      return { ...s, tab: a.value }
    case 'draft-note':
      return { ...s, noteDraft: a.value, noteError: '' }
    case 'save-note': {
      const body = s.noteDraft.trim()
      if (!body) return { ...s, noteError: '写点内容再保存' }
      const created = s.created + 1
      return {
        ...s,
        created,
        notes: [...s.notes, { id: `note-${created}`, lessonId: lesson.id, at: Math.floor(s.position), body }].toSorted((x, y) => x.at - y.at),
        noteDraft: '',
        notice: `笔记已保存在 ${formatClock(s.position)}`
      }
    }
    case 'draft-question':
      return { ...s, questionDraft: a.value, questionError: '' }
    case 'ask': {
      const body = s.questionDraft.trim()
      if (body.length < 5) return { ...s, questionError: '请把问题写得具体一些，至少 5 个字' }
      const created = s.created + 1
      return { ...s, created, questions: [{ id: `q-${created}`, lessonId: lesson.id, author: '我', body }, ...s.questions], questionDraft: '', notice: '问题已提交，老师回复后会通知你' }
    }
    case 'complete': {
      if (s.done.includes(lesson.id)) return s
      const streak = s.checkedInToday ? s.streak : s.streak + 1
      return { ...s, done: [...s.done, lesson.id], streak, checkedInToday: true, playing: false, notice: `已完成本节，连续学习 ${streak} 天` }
    }
  }
}

const TABS: { id: LearnTab; label: string }[] = [
  { id: 'handout', label: '讲义' },
  { id: 'notes', label: '笔记' },
  { id: 'questions', label: '问答' }
]

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const PRIMARY = `inline-flex h-control-md cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const AREA = `w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive ${FOCUS}`

export function CourseLearningPlayer({ defaultState = initialPlayerState }: { defaultState?: PlayerState }) {
  const id = useId()
  const [s, dispatch] = useReducer(playerReducer, defaultState)
  const tabRefs = useRef<Partial<Record<LearnTab, HTMLButtonElement | null>>>({})
  const lesson = findLesson(s.lessonId)
  const cue = cueAt(lesson, s.position)
  const finished = s.done.includes(lesson.id)
  const next = LESSONS[LESSONS.indexOf(lesson) + 1]
  const percent = coursePercent(s.done)
  const notes = s.notes.filter(n => n.lessonId === lesson.id)
  const questions = s.questions.filter(q => q.lessonId === lesson.id)

  useEffect(() => {
    if (!s.playing) return
    const timer = setInterval(() => dispatch({ type: 'tick' }), 1000)
    return () => clearInterval(timer)
  }, [s.playing])

  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex(t => t.id === s.tab)
    const target =
      e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length]
      : e.key === 'ArrowLeft' ? TABS[(i - 1 + TABS.length) % TABS.length]
      : e.key === 'Home' ? TABS[0]
      : e.key === 'End' ? TABS[TABS.length - 1]
      : null
    if (!target) return
    e.preventDefault()
    dispatch({ type: 'tab', value: target.id })
    tabRefs.current[target.id]?.focus()
  }
  const submit = (type: 'save-note' | 'ask') => (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="grid grid-cols-1 @4xl:grid-cols-12">
        <div className="min-w-0 @4xl:col-span-8">
          <div data-stage={lesson.id} className="flex min-h-80 flex-col justify-between bg-foreground px-5 py-6 text-background @3xl:px-10 @3xl:py-8">
            <p className="text-sm">{lesson.title}</p>
            <p className="max-w-2xl py-8 text-2xl text-balance @3xl:text-4xl" style={HEADING}>{cue.text}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => dispatch({ type: 'toggle-play' })}
                className="inline-flex size-control-lg shrink-0 cursor-pointer items-center justify-center rounded-full bg-background text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background max-md:min-h-touch max-md:min-w-touch"
              >
                {s.playing ? <Pause aria-hidden className="size-5" /> : s.position >= lesson.duration ? <RotateCcw aria-hidden className="size-5" /> : <Play aria-hidden className="size-5" />}
                <span className="sr-only">{s.playing ? '暂停' : s.position >= lesson.duration ? '重新播放' : '播放'}</span>
              </button>
              <label htmlFor={`${id}-seek`} className="sr-only">播放进度</label>
              <input
                id={`${id}-seek`}
                type="range"
                min={0}
                max={lesson.duration}
                step={1}
                value={s.position}
                aria-valuetext={`${formatClock(s.position)}，共 ${formatClock(lesson.duration)}`}
                onChange={e => dispatch({ type: 'seek', at: Number(e.target.value) })}
                className="h-touch min-w-32 flex-1 cursor-pointer accent-background focus-visible:outline-2 focus-visible:outline-background"
              />
              <span className="font-numeric text-sm tabular-nums">{formatClock(s.position)} / {formatClock(lesson.duration)}</span>
            </div>
          </div>

          <div className="px-5 py-6 @3xl:px-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>胶片冲洗入门</h2>
                <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">{s.notice || (finished ? '本节已完成，可以随时重看' : '看完后打卡，记录今天的学习')}</p>
              </div>
              {finished ? (
                next ? (
                  <button type="button" onClick={() => dispatch({ type: 'open', id: next.id })} className={PRIMARY}>学习下一节</button>
                ) : (
                  <p className="inline-flex items-center gap-1.5 text-sm font-strong text-success"><Check aria-hidden className="size-4" />已学完最后一节</p>
                )
              ) : (
                <button type="button" onClick={() => dispatch({ type: 'complete' })} className={PRIMARY}>
                  <Check aria-hidden className="size-4" />
                  完成打卡
                </button>
              )}
            </div>

            <div role="tablist" aria-label="学习资料" onKeyDown={onTabKey} className="mt-6 flex gap-6 border-b border-border">
              {TABS.map(t => (
                <button
                  key={t.id}
                  ref={el => { tabRefs.current[t.id] = el }}
                  type="button"
                  role="tab"
                  id={`${id}-tab-${t.id}`}
                  aria-selected={s.tab === t.id}
                  aria-controls={s.tab === t.id ? `${id}-panel` : undefined}
                  tabIndex={s.tab === t.id ? 0 : -1}
                  onClick={() => dispatch({ type: 'tab', value: t.id })}
                  className={`-mb-px h-control-lg cursor-pointer border-b-2 px-1 text-base transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                    s.tab === t.id ? 'border-primary font-strong text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.label}
                  {t.id === 'notes' && notes.length > 0 && <span className="ml-1.5 font-numeric text-sm tabular-nums">{notes.length}</span>}
                  {t.id === 'questions' && questions.length > 0 && <span className="ml-1.5 font-numeric text-sm tabular-nums">{questions.length}</span>}
                </button>
              ))}
            </div>

            <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${s.tab}`} data-panel={s.tab} tabIndex={0} className={`mt-6 min-h-60 max-w-prose ${FOCUS}`}>
              {s.tab === 'handout' && lesson.handout.map(h => (
                <div key={h.heading} className="mb-6 last:mb-0">
                  <h3 className="text-lg" style={HEADING}>{h.heading}</h3>
                  <p className="mt-1.5 text-base">{h.body}</p>
                </div>
              ))}

              {s.tab === 'notes' && (
                <>
                  <form noValidate onSubmit={submit('save-note')}>
                    <label htmlFor={`${id}-note`} className="mb-1 block text-sm font-strong">在 <span className="font-numeric tabular-nums">{formatClock(s.position)}</span> 处记笔记</label>
                    <textarea id={`${id}-note`} rows={2} value={s.noteDraft} onChange={e => dispatch({ type: 'draft-note', value: e.target.value })} aria-invalid={!!s.noteError} aria-describedby={s.noteError ? `${id}-note-error` : undefined} className={AREA} />
                    {s.noteError && <p id={`${id}-note-error`} role="alert" className="mt-1 flex items-center gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="size-4 shrink-0" />{s.noteError}</p>}
                    <button type="submit" className={`mt-2 ${PRIMARY}`}>保存笔记</button>
                  </form>
                  {notes.length === 0 ? (
                    <p className="mt-6 text-sm text-muted-foreground">本节还没有笔记。笔记会记住当前播放位置，点时间就能跳回去。</p>
                  ) : (
                    <ul aria-label="本节笔记" className="mt-6 divide-y divide-border border-y border-border">
                      {notes.map(n => (
                        <li key={n.id} data-note={n.id} className="flex items-start gap-4 py-3 text-sm">
                          <button type="button" onClick={() => dispatch({ type: 'seek', at: n.at })} className={`shrink-0 cursor-pointer rounded-sm font-numeric text-primary tabular-nums underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>
                            <span className="sr-only">跳到 </span>{formatClock(n.at)}
                          </button>
                          <p className="min-w-0 break-words">{n.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              {s.tab === 'questions' && (
                <>
                  <form noValidate onSubmit={submit('ask')}>
                    <label htmlFor={`${id}-question`} className="mb-1 block text-sm font-strong">向老师提问</label>
                    <textarea id={`${id}-question`} rows={2} value={s.questionDraft} onChange={e => dispatch({ type: 'draft-question', value: e.target.value })} placeholder="写明胶卷、药液和温度，老师更容易判断" aria-invalid={!!s.questionError} aria-describedby={s.questionError ? `${id}-question-error` : undefined} className={AREA} />
                    {s.questionError && <p id={`${id}-question-error`} role="alert" className="mt-1 flex items-center gap-1.5 text-sm text-destructive"><CircleAlert aria-hidden className="size-4 shrink-0" />{s.questionError}</p>}
                    <button type="submit" className={`mt-2 ${PRIMARY}`}>提交问题</button>
                  </form>
                  {questions.length === 0 ? (
                    <p className="mt-6 text-sm text-muted-foreground">本节还没有人提问。</p>
                  ) : (
                    <ul aria-label="本节问答" className="mt-6 flex flex-col gap-5">
                      {questions.map(q => (
                        <li key={q.id} data-question={q.id} className="text-sm">
                          <p className="font-strong">{q.author}问：{q.body}</p>
                          {q.answer ? <p className="mt-1.5 border-l-2 border-primary pl-3">{q.answer}</p> : <p className="mt-1.5 flex items-center gap-1.5 text-muted-foreground"><Clock aria-hidden className="size-4" />等待老师回复</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <nav aria-label="课程目录" className="border-t border-border bg-surface-sunken px-5 py-6 @4xl:col-span-4 @4xl:border-t-0 @4xl:border-l @4xl:px-6">
          <div className="flex items-end justify-between gap-4">
            <p className="font-numeric text-3xl tabular-nums" style={{ fontWeight: 'var(--typo-weight-heading)' }}>{percent}%</p>
            <p className="flex items-center gap-1.5 text-sm"><Flame aria-hidden className="size-4" />连续学习 {s.streak} 天</p>
          </div>
          <div role="progressbar" aria-label="课程进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
            <div className="h-full bg-primary transition-all motion-reduce:transition-none" style={{ width: `${percent}%` }} />
          </div>
          <ol className="mt-6 flex flex-col gap-6">
            {COURSE.map(c => (
              <li key={c.id}>
                <h3 className="flex items-baseline justify-between gap-3 text-base" style={HEADING}>
                  {c.title}
                  <span className="font-numeric text-sm text-muted-foreground tabular-nums">{c.lessons.filter(l => s.done.includes(l.id)).length}/{c.lessons.length}</span>
                </h3>
                <ol className="mt-2 flex flex-col gap-1">
                  {c.lessons.map(l => {
                    const active = l.id === lesson.id
                    const done = s.done.includes(l.id)
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          aria-current={active ? 'step' : undefined}
                          onClick={() => dispatch({ type: 'open', id: l.id })}
                          className={`flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                            active ? 'bg-card font-strong text-card-foreground shadow-sm' : 'text-foreground hover:bg-accent hover:text-accent-foreground'
                          }`}
                        >
                          <span aria-hidden className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full border ${done ? 'border-success bg-success text-success-foreground' : active ? 'border-primary' : 'border-input'}`}>
                            {done && <Check className="size-3.5" />}
                          </span>
                          <span className="min-w-0 flex-1">{l.title}{done && <span className="sr-only">，已完成</span>}</span>
                          <span className="shrink-0 font-numeric text-muted-foreground tabular-nums">{formatClock(l.duration)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  )
}
