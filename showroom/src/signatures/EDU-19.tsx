import { useId, useReducer, type Dispatch } from 'react'
import { ArrowRight, Bookmark, NotebookPen, Telescope } from 'lucide-react'
import { cn } from '../lib/cn'

const lessons = [
  {
    title: '认出北斗', minutes: 8, cue: '03:20',
    opening: '先在北边的夜空里找一把长柄勺。把视线放宽些，试着一次看见勺口和勺柄，别急着数星星。',
    closing: '四颗星围成斗身，另外三颗从斗身的一角弯出去，连成斗柄。转一转纸上的星图，让勺柄朝向和天空中一致。',
    question: '只沿着斗身描一圈，会经过几颗星？',
    choices: ['三颗', '四颗', '七颗'], correct: 1,
    explanation: '斗身是四边形。再接上斗柄的三颗星，才是完整的北斗七星。'
  },
  {
    title: '斗口的两颗星', minutes: 12, cue: '05:10',
    opening: '用手遮住图里的斗柄。看斗身离手最远的一条短边，边上的两颗星就是我们要找的指极星。',
    closing: '从斗底的天璇走到斗口的天枢，在心里画一支箭头。即便手里的纸转了半圈，箭头的起点和终点也不会交换。',
    question: '找北极星时，这支箭头应指向哪边？',
    choices: ['从天枢指向天璇', '沿着斗柄末端', '从天璇指向天枢'], correct: 2,
    explanation: '天璇是起点，天枢是经过的第二颗星。沿这个方向继续看，才会靠近北极星。'
  },
  {
    title: '用一把星尺找北极星', minutes: 10, cue: '04:30',
    opening: '想象手里有一把透明的短尺。把零刻度对准天璇，另一端搭在天枢上。这两颗星在你眼里的间隔，就是今晚的一个尺长。',
    closing: '从天枢出发，沿着刚才的方向把短尺向前挪大约五次。停下来，让眼睛适应暗处。尺尖附近那颗不太起眼的星，就是北极星。',
    question: '从天枢开始，还要向前量几个尺长？',
    choices: ['约两个', '约五个', '约七个'], correct: 1,
    explanation: '天璇到天枢定出一格。从天枢开始，沿同一方向再量约五格，落点就在北极星附近。'
  },
  {
    title: '把北方落在地面上', minutes: 9, cue: '03:45',
    opening: '找到北极星后，想象一根细线从它的位置垂下来，一直落到地平线。线的下端，就是大致的正北方。',
    closing: '沿这根线往下看，挑一处容易再认的屋角或树梢。低头看一眼笔记，再借这个地标抬头找到北极星。',
    question: '要在地面标出北方，该从北极星往哪里看？',
    choices: ['竖直向下看', '沿斗柄看', '沿星尺反向看'], correct: 0,
    explanation: '北极星接近北天极。它在地平线上的垂直投影大致指向北方。'
  },
  {
    title: '画一页观测手记', minutes: 11, cue: '06:00',
    opening: '在纸下方留一条窄边，画出刚才选的地标。标好北方和观测时间，先点出北极星，再添上斗身和斗柄。',
    closing: '隔一段时间，站回原处再画一遍。把两张纸上的地标对齐，看看北斗绕着哪一点转过了一个角度。',
    question: '比较同一地点两次观测时，先对齐什么？',
    choices: ['斗柄末端', '天璇和天枢', '地面上的固定地标'], correct: 2,
    explanation: '固定地标保留了相同的观察方向。对齐它，才方便看出北斗位置的变化。'
  }
]

export const initialStudy = {
  current: 2,
  completed: lessons.map((_, i) => i < 2),
  answers: {} as Record<number, number | undefined>,
  notesOpen: false,
  notes: {} as Record<string, string>
}
type Study = typeof initialStudy
type Action =
  | { type: 'select' | 'toggleDone'; index: number }
  | { type: 'answer'; choice: number }
  | { type: 'toggleNotes' }
  | { type: 'write'; cue: string; text: string }

export function studyReducer(state: Study, action: Action): Study {
  switch (action.type) {
    case 'select': return { ...state, current: action.index }
    case 'toggleDone': return {
      ...state, completed: state.completed.map((done, i) => i === action.index ? !done : done)
    }
    case 'answer': return { ...state, answers: { ...state.answers, [state.current]: action.choice } }
    case 'toggleNotes': return { ...state, notesOpen: !state.notesOpen }
    case 'write': return { ...state, notes: { ...state.notes, [state.current + '/' + action.cue]: action.text } }
  }
}

export function progress({ completed, current }: Study) {
  const count = completed.filter(Boolean).length
  const remaining = lessons.reduce((sum, lesson, i) => sum + (completed[i] ? 0 : lesson.minutes), 0)
  const next = completed[current] ? completed.indexOf(false) : current
  return { count, remaining, percent: Math.round(count / lessons.length * 100), next }
}

// 天璇 → 天枢为一格，虚线延长五格。图形仅用当前主题的前景与主色。
function StarChart() {
  const stars = [[39, 23], [88, 41], [134, 32], [190, 46], [158, 72], [188, 132], [224, 114]]
  return (
    <figure className="sr-well px-3 py-2">
      <svg viewBox="0 0 440 168" className="mx-auto block w-full max-w-lg" aria-hidden="true">
        <g fill="currentColor" opacity="0.3">
          {Array.from({ length: 65 }, (_, i) => (
            <circle key={i} cx={(i * 127 + 17) % 440} cy={(i * i * 13 + 23 * i) % 168} r={i % 3 ? 0.7 : 1.2} />
          ))}
        </g>
        <path d="M39 23 88 41 134 32 190 46 158 72 188 132 224 114 190 46" fill="none" stroke="currentColor" opacity="0.6" />
        {stars.map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill="currentColor" />)}
        <g className="text-primary" stroke="currentColor" fill="none">
          <path d="M188 132 224 114" strokeWidth="2" />
          <path d="M224 114 404 24" strokeDasharray="4 4" />
          {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${222 + 36 * i} ${109 - 18 * i}l4 10`} />)}
          <circle cx="404" cy="24" r="12" />
          <circle cx="404" cy="24" r="4" fill="currentColor" />
        </g>
        <g className="text-sm" fill="currentColor">
          <text x="40" y="75">斗柄</text>
          <text x="152" y="155">天璇</text>
          <text x="223" y="139">天枢</text>
          <text x="367" y="61">北极星</text>
        </g>
      </svg>
      <figcaption className="pb-1 text-center text-sm text-muted-foreground">北斗寻星图 · 从天璇经天枢，向外延伸约五倍间距</figcaption>
    </figure>
  )
}

const number = (index: number) => String(index + 1).padStart(2, '0')
const transition = 'motion-safe:transition-colors motion-reduce:transition-none'

export function CourseView({ id, state, dispatch }: { id: string; state: Study; dispatch: Dispatch<Action> }) {
  const { current, completed, notesOpen } = state
  const { count, remaining, percent, next } = progress(state)
  const lesson = lessons[current]
  const answer = state.answers[current]
  const cues = ['00:00', lesson.cue]

  function read(index: number) {
    dispatch({ type: 'select', index })
    // 等标题更新后再移焦，窄屏也能从课纲直接进入讲义。
    requestAnimationFrame(() => {
      const heading = document.getElementById(id + '-lesson')
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    })
  }

  return (
    <main aria-labelledby={id} className="sr-page mx-auto min-h-full w-full max-w-[1680px] bg-background px-4 py-6 font-sans text-foreground sm:px-8 lg:px-12 lg:py-9">
      <header className="flex flex-wrap items-center justify-between gap-5 border-b border-border pb-6">
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Telescope aria-hidden className="size-5 text-primary" />夜课书签学院 · 自然观察
          </p>
          <h1 id={id} className="sr-h text-2xl sm:text-3xl">北半球观星入门</h1>
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-4 sm:max-w-xl">
          <div className="min-w-48 flex-1">
            <div role="status" aria-atomic="true" className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span>章节完成率 <strong className="sr-num text-lg">{percent}%</strong></span>
              <span className="text-muted-foreground">预计剩余 {remaining} 分钟</span>
            </div>
            <div role="progressbar" aria-label="课程进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
              aria-valuetext={`已完成 ${count} / ${lessons.length} 课时`} className="mt-2 flex gap-1">
              {lessons.map(({ title }, i) => (
                <span key={title} className={cn('h-1.5 flex-1 rounded-sm', i < count ? 'bg-primary' : 'bg-border')} />
              ))}
            </div>
          </div>
          <button type="button" onClick={() => read(next < 0 ? 0 : next)} aria-controls={id + '-lesson'}
            className={cn('flex min-h-control-lg items-center justify-center gap-2 rounded-md bg-primary px-5 font-strong text-primary-foreground hover:underline max-sm:w-full', transition)}>
            {next < 0 ? '回顾课程' : '继续学习'}<ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-7 lg:grid-cols-12 lg:gap-10">
        <nav aria-label="章节大纲" className="sr-well p-2 lg:col-span-4 xl:col-span-3">
          <h2 className="flex items-center justify-between px-2 py-3 text-base">
            章节大纲<span className="sr-num text-sm text-muted-foreground">{count} / {lessons.length}</span>
          </h2>
          <ol className="space-y-1">
            {lessons.map(({ title, minutes }, i) => (
              <li key={title} className={cn('flex items-center rounded-md', current === i && 'bg-card text-card-foreground shadow-sm')}>
                <button type="button" aria-current={current === i ? 'step' : undefined} aria-controls={id + '-lesson'}
                  className={cn('flex min-h-control-md min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-muted', transition)}
                  onClick={() => read(i)}>
                  {current === i
                    ? <Bookmark aria-hidden className="size-5 shrink-0 fill-current text-primary" />
                    : <span aria-hidden className="sr-num w-5 shrink-0 text-center text-sm text-muted-foreground">{number(i)}</span>}
                  <span>{title}<span className="block text-sm text-muted-foreground">{minutes} 分钟</span></span>
                </button>
                <label className="grid size-touch shrink-0 cursor-pointer place-items-center">
                  <input type="checkbox" checked={completed[i]} aria-label={`${title}已完成`}
                    onChange={() => dispatch({ type: 'toggleDone', index: i })} className="size-4 cursor-pointer accent-primary" />
                </label>
              </li>
            ))}
          </ol>
        </nav>

        <article aria-labelledby={id + '-lesson'} className="mx-auto min-w-0 w-full max-w-3xl lg:col-span-8 xl:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-muted-foreground">第 {number(current)} 课 · 讲义 · {lesson.minutes} 分钟</p>
            <button type="button" aria-expanded={notesOpen} aria-controls={id + '-notes'}
              onClick={() => dispatch({ type: 'toggleNotes' })}
              className={cn('flex min-h-control-md items-center gap-2 rounded-md px-3 hover:bg-muted aria-expanded:bg-accent aria-expanded:text-accent-foreground', transition)}>
              <NotebookPen aria-hidden className="size-4" />{notesOpen ? '收起' : '展开'}学习笔记
            </button>
          </div>
          <h2 tabIndex={-1} id={id + '-lesson'} className="sr-h mb-5 mt-2 scroll-mt-32 text-balance text-2xl">{lesson.title}</h2>
          <div className="space-y-6">
            {cues.map((cue, i) => (
              <div key={cue} className="sm:flex sm:gap-4">
                <span className="sr-num shrink-0 text-sm text-muted-foreground sm:pt-1">{cue}</span>
                <div className="min-w-0 flex-1 space-y-5 text-lg leading-loose">
                  <p>{i === 0 ? lesson.opening : lesson.closing}</p>
                  {i === 0 && <StarChart />}
                </div>
              </div>
            ))}
          </div>

          <section id={id + '-notes'} hidden={!notesOpen} aria-label="学习笔记" className="mt-6 space-y-3 border-t border-border pt-5">
            <h3 className="sr-h text-lg">学习笔记</h3>
            {notesOpen && cues.map(cue => (
              <label key={cue} className="flex flex-wrap items-start gap-3">
                <span className="sr-num pt-2 text-sm text-muted-foreground">{cue}</span>
                <textarea rows={2} className="sr-field min-w-0 flex-1 p-2 motion-reduce:transition-none"
                  placeholder="记下这一段的观察…" value={state.notes[current + '/' + cue] ?? ''}
                  onChange={event => dispatch({ type: 'write', cue, text: event.currentTarget.value })} />
              </label>
            ))}
            <p className="text-sm text-muted-foreground">按讲义时间分段记录，仅在本次学习中保留。</p>
          </section>

          <section className="mt-7 border-t border-border pt-5" aria-label="随堂测验">
            <h3 className="sr-h mb-3 text-lg">随堂测验</h3>
            <fieldset className="min-w-0" key={current}>
              <legend className="mb-3">{lesson.question}</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {lesson.choices.map((choice, i) => (
                  <label key={choice} className={cn('flex min-h-control-md cursor-pointer items-center gap-2 rounded-md border px-3 py-2', transition,
                    answer === i ? 'border-primary bg-card text-card-foreground' : 'border-border hover:bg-muted')}>
                    <input type="radio" name={id + '-answer'} checked={answer === i} className="shrink-0 accent-primary"
                      onChange={() => dispatch({ type: 'answer', choice: i })} />
                    {choice}
                  </label>
                ))}
              </div>
            </fieldset>
            <div role="status" aria-atomic="true">
              {answer !== undefined && (
                <p className="sr-prose mt-3 border-l-2 border-primary pl-3">
                  <strong>{answer === lesson.correct ? '回答正确。' : '再试一次。'}</strong>{lesson.explanation}
                </p>
              )}
            </div>
          </section>
        </article>
      </div>
    </main>
  )
}

export default function Edu19() {
  const [state, dispatch] = useReducer(studyReducer, initialStudy)
  return <CourseView id={useId()} state={state} dispatch={dispatch} />
}
