import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { ArrowLeft, Check, CircleAlert } from 'lucide-react'

export type Option = { id: string; label: string }
export type Question =
  | { id: string; kind: 'single'; title: string; hint: string; options: Option[] }
  | { id: string; kind: 'multi'; title: string; hint: string; options: Option[]; max: number }
  | { id: string; kind: 'rating'; title: string; hint: string; items: Option[] }
  | { id: string; kind: 'text'; title: string; hint: string; max: number }

export type Answers = {
  single: Record<string, string>
  multi: Record<string, string[]>
  /** 键为 题目:评分项 */
  rating: Record<string, number>
  text: Record<string, string>
}

export const RATING_LABELS = ['很不满意', '不太满意', '一般', '比较满意', '非常满意']

export const QUESTIONS: Question[] = [
  {
    id: 'frequency',
    kind: 'single',
    title: '你一周在食堂吃几次午饭？',
    hint: '按最近一个月的平均情况选择。',
    options: [
      { id: 'daily', label: '几乎每天' },
      { id: 'often', label: '两到四次' },
      { id: 'rarely', label: '一次或更少' },
      { id: 'never', label: '从来不去' }
    ]
  },
  {
    id: 'reasons',
    kind: 'multi',
    title: '不去食堂的原因是什么？',
    hint: '最多选 2 项。',
    max: 2,
    options: [
      { id: 'queue', label: '排队太久' },
      { id: 'taste', label: '口味不合适' },
      { id: 'diet', label: '有饮食限制，选择太少' },
      { id: 'bring', label: '习惯自己带饭' }
    ]
  },
  {
    id: 'counters',
    kind: 'multi',
    title: '你常去哪几个窗口？',
    hint: '最多选 3 项。',
    max: 3,
    options: [
      { id: 'home', label: '家常小炒' },
      { id: 'noodle', label: '现煮面档' },
      { id: 'light', label: '轻食沙拉' },
      { id: 'spicy', label: '麻辣香锅' },
      { id: 'halal', label: '清真窗口' }
    ]
  },
  {
    id: 'scores',
    kind: 'rating',
    title: '给食堂的这几方面打个分',
    hint: '1 分很不满意，5 分非常满意。',
    items: [
      { id: 'taste', label: '口味' },
      { id: 'queue', label: '排队时间' },
      { id: 'price', label: '价格' }
    ]
  },
  { id: 'comment', kind: 'text', title: '还有什么想告诉我们的？', hint: '选填。食堂经理会逐条阅读。', max: 200 }
]

export type SurveyState = { step: number; answers: Answers; error: string; submitted: boolean }
export type SurveyAction =
  | { type: 'single'; question: string; value: string }
  | { type: 'multi'; question: string; value: string }
  | { type: 'rating'; question: string; item: string; value: number }
  | { type: 'text'; question: string; value: string }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'edit'; question: string }
  | { type: 'restart' }

export const initialSurveyState: SurveyState = { step: 0, answers: { single: {}, multi: {}, rating: {}, text: {} }, error: '', submitted: false }

/** 从不去食堂的人只回答原因，跳过窗口与评分。 */
export function stepsFor(answers: Answers): Question[] {
  const skip = answers.single.frequency === 'never' ? ['counters', 'scores'] : ['reasons']
  return QUESTIONS.filter(q => !skip.includes(q.id))
}

export function validate(q: Question, answers: Answers): string {
  switch (q.kind) {
    case 'single':
      return answers.single[q.id] ? '' : '请选择一项再继续'
    case 'multi':
      return (answers.multi[q.id] ?? []).length > 0 ? '' : '请至少选择一项'
    case 'rating': {
      const missing = q.items.filter(i => !answers.rating[`${q.id}:${i.id}`])
      return missing.length > 0 ? `还没有给${missing.map(i => i.label).join('、')}打分` : ''
    }
    case 'text': {
      const over = (answers.text[q.id] ?? '').length - q.max
      return over > 0 ? `超出 ${over} 个字，请精简后再提交` : ''
    }
  }
}

export function summarize(q: Question, answers: Answers): string {
  switch (q.kind) {
    case 'single':
      return q.options.find(o => o.id === answers.single[q.id])?.label ?? '未回答'
    case 'multi':
      return q.options.filter(o => answers.multi[q.id]?.includes(o.id)).map(o => o.label).join('、') || '未回答'
    case 'rating':
      return q.items.map(i => `${i.label} ${answers.rating[`${q.id}:${i.id}`] ?? 0} 分`).join('，')
    case 'text':
      return answers.text[q.id]?.trim() || '没有补充'
  }
}

export function surveyReducer(s: SurveyState, a: SurveyAction): SurveyState {
  const steps = stepsFor(s.answers)
  switch (a.type) {
    case 'single':
      return { ...s, error: '', answers: { ...s.answers, single: { ...s.answers.single, [a.question]: a.value } } }
    case 'multi': {
      const q = QUESTIONS.find(x => x.id === a.question)
      if (q?.kind !== 'multi') return s
      const now = s.answers.multi[a.question] ?? []
      if (!now.includes(a.value) && now.length >= q.max) return { ...s, error: `最多选 ${q.max} 项，请先取消一项` }
      const next = now.includes(a.value) ? now.filter(x => x !== a.value) : [...now, a.value]
      return { ...s, error: '', answers: { ...s.answers, multi: { ...s.answers.multi, [a.question]: next } } }
    }
    case 'rating':
      return { ...s, error: '', answers: { ...s.answers, rating: { ...s.answers.rating, [`${a.question}:${a.item}`]: a.value } } }
    case 'text':
      return { ...s, error: '', answers: { ...s.answers, text: { ...s.answers.text, [a.question]: a.value } } }
    case 'next': {
      const error = validate(steps[s.step], s.answers)
      if (error) return { ...s, error }
      return s.step === steps.length - 1 ? { ...s, error: '', submitted: true } : { ...s, error: '', step: s.step + 1 }
    }
    case 'back':
      return { ...s, error: '', step: Math.max(0, s.step - 1) }
    case 'edit': {
      const step = steps.findIndex(q => q.id === a.question)
      return step < 0 ? s : { ...s, error: '', submitted: false, step }
    }
    case 'restart':
      return initialSurveyState
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const PRIMARY = `inline-flex h-control-lg cursor-pointer items-center rounded-md bg-primary px-6 text-base font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const OUTLINE = `inline-flex h-control-lg cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-5 text-base font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`
const CHOICE = `flex cursor-pointer items-center gap-3 rounded-md border border-input bg-background px-4 py-3 text-base text-foreground transition-colors hover:bg-accent hover:text-accent-foreground has-checked:border-primary has-checked:bg-secondary has-checked:font-strong has-checked:text-secondary-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN}`

export function MultiStepSurveyForm({ defaultState = initialSurveyState }: { defaultState?: SurveyState }) {
  const id = useId()
  const [s, dispatch] = useReducer(surveyReducer, defaultState)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const steps = stepsFor(s.answers)
  const q = steps[s.step]
  const page = s.submitted ? 'receipt' : q.id
  const shownPage = useRef(page)
  const last = s.step === steps.length - 1
  // 完成的题数，而不是当前题号：第一题未答时进度为 0
  const progress = Math.round(((s.submitted ? steps.length : s.step) / steps.length) * 100)
  const describedBy = [`${id}-hint`, s.error && `${id}-error`].filter(Boolean).join(' ')

  // 换题后把焦点移到新题目，读屏用户能立即听到题干
  useEffect(() => {
    if (shownPage.current === page) return
    shownPage.current = page
    headingRef.current?.focus()
  }, [page])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (validate(q, s.answers)) {
      // 评分题定位到第一个没打分的项目，其余题型定位到第一个控件
      const missing = q.kind === 'rating' ? q.items.find(i => !s.answers.rating[`${q.id}:${i.id}`])?.id : undefined
      formRef.current?.querySelector<HTMLElement>(missing ? `[data-rating="${missing}"] input` : 'input, textarea')?.focus()
    }
    dispatch({ type: 'next' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-5 py-8 @2xl:px-10 @2xl:py-12">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={`${id}-title`} className="text-lg" style={HEADING}>园区食堂满意度问卷</h2>
          <p className="text-sm text-muted-foreground">{s.submitted ? '已完成' : `第 ${s.step + 1} 题，共 ${steps.length} 题`}</p>
        </div>
        <div role="progressbar" aria-label="问卷进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="mt-3 flex gap-1.5">
          {steps.map((x, i) => (
            <span key={x.id} className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <span className={`block h-full rounded-full bg-primary transition-all motion-reduce:transition-none ${s.submitted || i < s.step ? 'w-full' : i === s.step ? 'w-1/3' : 'w-0'}`} />
            </span>
          ))}
        </div>

        {s.submitted ? (
          <div data-receipt="true" className="mt-10">
            <span aria-hidden className="inline-flex size-12 items-center justify-center rounded-full bg-success text-success-foreground"><Check className="size-6" /></span>
            <h3 ref={headingRef} tabIndex={-1} className="mt-4 text-3xl outline-none" style={HEADING}>谢谢，已收到你的回答</h3>
            <p className="mt-2 max-w-prose text-base text-muted-foreground">结果会在 8 月 5 日汇总公布。在那之前，你可以随时回来修改。</p>
            <dl className="mt-8 border-t border-border">
              {steps.map(x => (
                <div key={x.id} data-answer={x.id} className="grid grid-cols-1 gap-x-6 gap-y-1 border-b border-border py-4 @xl:grid-cols-12">
                  <dt className="text-sm text-muted-foreground @xl:col-span-5">{x.title}</dt>
                  <dd className="flex min-w-0 items-start justify-between gap-4 text-base @xl:col-span-7">
                    <span className="min-w-0 break-words">{summarize(x, s.answers)}</span>
                    <button type="button" onClick={() => dispatch({ type: 'edit', question: x.id })} className={`shrink-0 cursor-pointer rounded-sm text-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}>
                      修改<span className="sr-only">：{x.title}</span>
                    </button>
                  </dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => dispatch({ type: 'restart' })} className={`mt-8 ${OUTLINE}`}>重新填写</button>
          </div>
        ) : (
          <form ref={formRef} noValidate onSubmit={submit} data-step={q.id} className="mt-10">
            <h3 id={`${id}-question`} ref={headingRef} tabIndex={-1} className="text-3xl outline-none" style={HEADING}>{q.title}</h3>
            <p id={`${id}-hint`} className="mt-2 text-base text-muted-foreground">{q.hint}</p>

            <div className="mt-6">
              {q.kind === 'single' && (
                <div role="radiogroup" aria-labelledby={`${id}-question`} aria-describedby={describedBy} className="flex flex-col gap-2.5">
                  {q.options.map(o => (
                    <label key={o.id} className={CHOICE}>
                      <input type="radio" name={`${id}-${q.id}`} checked={s.answers.single[q.id] === o.id} onChange={() => dispatch({ type: 'single', question: q.id, value: o.id })} className="size-4 cursor-pointer accent-primary outline-none" />
                      {o.label}
                    </label>
                  ))}
                </div>
              )}

              {q.kind === 'multi' && (
                <div role="group" aria-labelledby={`${id}-question`} aria-describedby={describedBy} className="grid grid-cols-1 gap-2.5 @lg:grid-cols-2">
                  {q.options.map(o => (
                    <label key={o.id} className={CHOICE}>
                      <input type="checkbox" checked={s.answers.multi[q.id]?.includes(o.id) ?? false} onChange={() => dispatch({ type: 'multi', question: q.id, value: o.id })} className="size-4 cursor-pointer accent-primary outline-none" />
                      {o.label}
                    </label>
                  ))}
                </div>
              )}

              {q.kind === 'rating' && (
                <div className="divide-y divide-border border-y border-border">
                  {q.items.map(item => {
                    const value = s.answers.rating[`${q.id}:${item.id}`]
                    return (
                      <fieldset key={item.id} data-rating={item.id} aria-describedby={describedBy} className="py-4">
                        <legend className="float-left text-base font-strong">{item.label}</legend>
                        <p className="text-right text-sm text-muted-foreground">{value ? RATING_LABELS[value - 1] : '未打分'}</p>
                        <div className="clear-both grid grid-cols-5 gap-2 pt-2">
                          {RATING_LABELS.map((label, i) => (
                            <label key={label} className={`flex h-control-lg cursor-pointer items-center justify-center rounded-md border border-input font-numeric text-lg tabular-nums transition-colors hover:bg-accent hover:text-accent-foreground has-checked:border-primary has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS_WITHIN}`}>
                              <input type="radio" name={`${id}-${item.id}`} checked={value === i + 1} onChange={() => dispatch({ type: 'rating', question: q.id, item: item.id, value: i + 1 })} className="sr-only" />
                              {i + 1}
                              <span className="sr-only">分，{label}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )
                  })}
                </div>
              )}

              {q.kind === 'text' && (
                <div>
                  <label htmlFor={`${id}-text`} className="sr-only">{q.title}</label>
                  <textarea
                    id={`${id}-text`}
                    rows={5}
                    value={s.answers.text[q.id] ?? ''}
                    onChange={e => dispatch({ type: 'text', question: q.id, value: e.target.value })}
                    aria-invalid={!!s.error}
                    aria-describedby={describedBy}
                    className={`block w-full rounded-md border border-input bg-background p-4 text-base text-foreground aria-invalid:border-destructive ${FOCUS}`}
                  />
                  <p className="mt-1.5 text-right font-numeric text-sm text-muted-foreground tabular-nums">{(s.answers.text[q.id] ?? '').length} / {q.max}</p>
                </div>
              )}
            </div>

            {s.error && (
              <p id={`${id}-error`} role="alert" className="mt-4 flex items-center gap-2 text-base text-destructive">
                <CircleAlert aria-hidden className="size-5 shrink-0" />{s.error}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <button type="submit" className={`order-2 ml-auto ${PRIMARY}`}>{last ? '提交问卷' : '下一步'}</button>
              {s.step > 0 && <button type="button" onClick={() => dispatch({ type: 'back' })} className={`order-1 ${OUTLINE}`}><ArrowLeft aria-hidden className="size-4" />上一步</button>}
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
