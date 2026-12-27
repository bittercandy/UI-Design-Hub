import { useEffect, useId, useReducer, useRef, type FormEvent } from 'react'
import { AlertTriangle, CalendarDays, CircleAlert, Clock, Plus, Trash2 } from 'lucide-react'

export type WeekDayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri'
export type ScheduleCategory = 'review' | 'engineering' | 'client' | 'focus'

export type CalendarEvent = {
  id: string
  day: WeekDayId
  title: string
  category: ScheduleCategory
  startMin: number
  endMin: number
  location: string
}

export const WEEK_DAYS: { id: WeekDayId; label: string; date: string }[] = [
  { id: 'mon', label: '周一', date: '12/28' },
  { id: 'tue', label: '周二', date: '12/29' },
  { id: 'wed', label: '周三', date: '12/30' },
  { id: 'thu', label: '周四', date: '12/31' },
  { id: 'fri', label: '周五', date: '01/01' }
]

export const CATEGORY_META: Record<ScheduleCategory, { label: string; tone: string }> = {
  review: { label: '设计评审', tone: 'bg-brand text-brand-foreground' },
  engineering: { label: '研发同步', tone: 'bg-info text-info-foreground' },
  client: { label: '客户演示', tone: 'bg-warning text-warning-foreground' },
  focus: { label: '深度专注', tone: 'bg-secondary text-secondary-foreground' }
}

export const TIME_SLOTS = [
  540, 570, 600, 630, 660, 690, 720, 840, 870, 900, 930, 960, 990, 1020, 1050, 1080
]

export const INITIAL_EVENTS: CalendarEvent[] = [
  { id: 'ev-1', day: 'mon', title: 'Wave 4 区块视觉评审', category: 'review', startMin: 600, endMin: 660, location: '线上会议室 A' },
  { id: 'ev-2', day: 'mon', title: '前端构建性能优化专注时段', category: 'focus', startMin: 840, endMin: 960, location: '免打扰' },
  { id: 'ev-3', day: 'tue', title: '核心工作流接口对齐会', category: 'engineering', startMin: 630, endMin: 690, location: '3F 拱宸厅' },
  { id: 'ev-4', day: 'wed', title: '星图智造企业版部署演示', category: 'client', startMin: 870, endMin: 930, location: '腾讯会议' },
  { id: 'ev-5', day: 'thu', title: '无障碍键盘回归走查', category: 'review', startMin: 600, endMin: 660, location: '线上会议室 B' },
  { id: 'ev-6', day: 'fri', title: '周度发布复盘与下周排期', category: 'engineering', startMin: 900, endMin: 960, location: '主会场' }
]

export type CalendarState = {
  events: CalendarEvent[]
  categoryFilter: 'all' | ScheduleCategory
  formOpen: boolean
  draftTitle: string
  draftDay: WeekDayId
  draftCategory: ScheduleCategory
  draftStartMin: number
  draftEndMin: number
  draftLocation: string
  selectedEventId: string
  error: string
  failures: number
  notice: string
}

export type CalendarAction =
  | { type: 'filter'; value: 'all' | ScheduleCategory }
  | { type: 'toggle-form' }
  | { type: 'draft-title'; value: string }
  | { type: 'draft-day'; value: WeekDayId }
  | { type: 'draft-category'; value: ScheduleCategory }
  | { type: 'draft-start'; value: number }
  | { type: 'draft-end'; value: number }
  | { type: 'draft-location'; value: string }
  | { type: 'create-event' }
  | { type: 'select-event'; id: string }
  | { type: 'remove-event'; id: string }

export const initialCalendarState: CalendarState = {
  events: INITIAL_EVENTS,
  categoryFilter: 'all',
  formOpen: false,
  draftTitle: '',
  draftDay: 'mon',
  draftCategory: 'engineering',
  draftStartMin: 600,
  draftEndMin: 660,
  draftLocation: '线上会议室',
  selectedEventId: INITIAL_EVENTS[0].id,
  error: '',
  failures: 0,
  notice: ''
}

export function formatMinutes(mins: number) {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function findConflicts(events: CalendarEvent[], day: WeekDayId, startMin: number, endMin: number) {
  if (endMin <= startMin) return []
  return events.filter(ev => ev.day === day && ev.startMin < endMin && startMin < ev.endMin)
}

export function filterEvents(events: CalendarEvent[], category: 'all' | ScheduleCategory) {
  return category === 'all' ? events : events.filter(ev => ev.category === category)
}

export function calendarReducer(s: CalendarState, a: CalendarAction): CalendarState {
  switch (a.type) {
    case 'filter':
      return { ...s, categoryFilter: a.value }
    case 'toggle-form':
      return { ...s, formOpen: !s.formOpen, error: '' }
    case 'draft-title':
      return { ...s, draftTitle: a.value, error: '' }
    case 'draft-day':
      return { ...s, draftDay: a.value, error: '' }
    case 'draft-category':
      return { ...s, draftCategory: a.value }
    case 'draft-start':
      return { ...s, draftStartMin: a.value, error: '' }
    case 'draft-end':
      return { ...s, draftEndMin: a.value, error: '' }
    case 'draft-location':
      return { ...s, draftLocation: a.value }
    case 'select-event':
      return { ...s, selectedEventId: a.id }
    case 'remove-event': {
      const target = s.events.find(e => e.id === a.id)
      if (!target) return s
      const remaining = s.events.filter(e => e.id !== a.id)
      return {
        ...s,
        events: remaining,
        selectedEventId: s.selectedEventId === a.id ? (remaining[0]?.id ?? '') : s.selectedEventId,
        notice: `已移除日程「${target.title}」`
      }
    }
    case 'create-event': {
      const title = s.draftTitle.trim()
      if (!title) return { ...s, error: '请填写日程标题', failures: s.failures + 1 }
      if (s.draftEndMin <= s.draftStartMin) {
        return { ...s, error: '结束时间必须晚于开始时间', failures: s.failures + 1 }
      }
      const conflicts = findConflicts(s.events, s.draftDay, s.draftStartMin, s.draftEndMin)
      if (conflicts.length > 0) {
        return {
          ...s,
          error: `与「${conflicts[0].title}」（${formatMinutes(conflicts[0].startMin)}–${formatMinutes(conflicts[0].endMin)}）时间冲突，请调整时段`,
          failures: s.failures + 1
        }
      }
      const created: CalendarEvent = {
        id: `ev-${s.events.length + 1}`,
        day: s.draftDay,
        title,
        category: s.draftCategory,
        startMin: s.draftStartMin,
        endMin: s.draftEndMin,
        location: s.draftLocation.trim() || '线上会议室'
      }
      return {
        ...s,
        events: [...s.events, created],
        selectedEventId: created.id,
        formOpen: false,
        draftTitle: '',
        error: '',
        notice: `已安排日程「${title}」（${WEEK_DAYS.find(d => d.id === created.day)?.label} ${formatMinutes(created.startMin)}–${formatMinutes(created.endMin)}）`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function CalendarScheduleWeek({ defaultState = initialCalendarState }: { defaultState?: CalendarState }) {
  const id = useId()
  const [s, dispatch] = useReducer(calendarReducer, defaultState)
  const titleRef = useRef<HTMLInputElement>(null)
  const visible = filterEvents(s.events, s.categoryFilter)
  const liveConflicts = findConflicts(s.events, s.draftDay, s.draftStartMin, s.draftEndMin)
  const selected = s.events.find(ev => ev.id === s.selectedEventId) ?? null

  useEffect(() => {
    if (s.failures > 0) titleRef.current?.focus()
  }, [s.failures])

  const onCreate = (e: FormEvent) => {
    e.preventDefault()
    dispatch({ type: 'create-event' })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <CalendarDays aria-hidden className="size-icon shrink-0 text-primary" />
              周日程安排与冲突检视
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              2026 年第 53 周（12/28 – 01/01） · 统一统筹评审、研发同步与深度专注时段。
            </p>
          </div>
          <button
            type="button"
            aria-expanded={s.formOpen}
            aria-controls={`${id}-create-event`}
            onClick={() => dispatch({ type: 'toggle-form' })}
            className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
          >
            <Plus aria-hidden className="size-4 shrink-0" />
            {s.formOpen ? '收起新建表单' : '新建日程'}
          </button>
        </div>

        <form
          id={`${id}-create-event`}
          noValidate
          hidden={!s.formOpen}
          onSubmit={onCreate}
          className="mt-5 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-4 @2xl:p-5"
        >
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12">
            <div className="@3xl:col-span-4">
              <label htmlFor={`${id}-ev-title`} className="mb-1.5 block text-sm font-strong">日程主题</label>
              <input
                ref={titleRef}
                id={`${id}-ev-title`}
                type="text"
                value={s.draftTitle}
                onChange={e => dispatch({ type: 'draft-title', value: e.target.value })}
                aria-invalid={!!s.error}
                aria-describedby={`${id}-ev-note`}
                placeholder="例如：Q1 架构设计走查"
                className={`h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive max-md:min-h-touch ${FOCUS}`}
              />
            </div>

            <div className="@3xl:col-span-2">
              <label htmlFor={`${id}-ev-day`} className="mb-1.5 block text-sm font-strong">日期</label>
              <select
                id={`${id}-ev-day`}
                value={s.draftDay}
                onChange={e => dispatch({ type: 'draft-day', value: e.target.value as WeekDayId })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-2.5 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {WEEK_DAYS.map(day => (
                  <option key={day.id} value={day.id}>{day.label}（{day.date}）</option>
                ))}
              </select>
            </div>

            <div className="@3xl:col-span-2">
              <label htmlFor={`${id}-ev-start`} className="mb-1.5 block text-sm font-strong">开始时间</label>
              <select
                id={`${id}-ev-start`}
                value={s.draftStartMin}
                onChange={e => dispatch({ type: 'draft-start', value: Number(e.target.value) })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-2.5 font-numeric text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {TIME_SLOTS.slice(0, -1).map(slot => (
                  <option key={slot} value={slot}>{formatMinutes(slot)}</option>
                ))}
              </select>
            </div>

            <div className="@3xl:col-span-2">
              <label htmlFor={`${id}-ev-end`} className="mb-1.5 block text-sm font-strong">结束时间</label>
              <select
                id={`${id}-ev-end`}
                value={s.draftEndMin}
                onChange={e => dispatch({ type: 'draft-end', value: Number(e.target.value) })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-2.5 font-numeric text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {TIME_SLOTS.slice(1).map(slot => (
                  <option key={slot} value={slot}>{formatMinutes(slot)}</option>
                ))}
              </select>
            </div>

            <div className="@3xl:col-span-2">
              <label htmlFor={`${id}-ev-cat`} className="mb-1.5 block text-sm font-strong">分类</label>
              <select
                id={`${id}-ev-cat`}
                value={s.draftCategory}
                onChange={e => dispatch({ type: 'draft-category', value: e.target.value as ScheduleCategory })}
                className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-2.5 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                {(Object.keys(CATEGORY_META) as ScheduleCategory[]).map(cat => (
                  <option key={cat} value={cat}>{CATEGORY_META[cat].label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-52 flex-1">
              <label htmlFor={`${id}-ev-loc`} className="mb-1.5 block text-sm font-strong">地点或会议链接</label>
              <input
                id={`${id}-ev-loc`}
                type="text"
                value={s.draftLocation}
                onChange={e => dispatch({ type: 'draft-location', value: e.target.value })}
                className={`h-control-md w-full rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
              />
            </div>
            <button
              type="submit"
              className={`inline-flex h-control-md cursor-pointer items-center justify-center rounded-md bg-primary px-5 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              加入本周日程
            </button>
          </div>

          {liveConflicts.length > 0 && (
            <div
              role="alert"
              data-conflict-warning="true"
              className="mt-3 flex items-start gap-2 rounded-md border border-warning bg-card px-3 py-2.5 text-xs text-foreground"
            >
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
              <span>
                时段冲突提醒：与现有日程「{liveConflicts.map(c => c.title).join('、')}」存在重叠，请重新选择空闲时段。
              </span>
            </div>
          )}

          <p
            id={`${id}-ev-note`}
            role={s.error ? 'alert' : undefined}
            className={`mt-2.5 flex items-center gap-1.5 text-xs ${s.error ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {s.error && <CircleAlert aria-hidden className="size-3.5 shrink-0" />}
            {s.error || '系统会在保存前自动检测同一天内是否存在重叠会议。'}
          </p>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <fieldset>
            <legend className="sr-only">按分类筛选日程</legend>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['all', '全部分类'],
                ['review', '设计评审'],
                ['engineering', '研发同步'],
                ['client', '客户演示'],
                ['focus', '深度专注']
              ] as const).map(([val, label]) => (
                <label
                  key={val}
                  className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border px-3 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                    s.categoryFilter === val
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${id}-cat-filter`}
                    value={val}
                    checked={s.categoryFilter === val}
                    onChange={() => dispatch({ type: 'filter', value: val })}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <p role="status" className="min-h-5 text-xs text-muted-foreground">
            {s.notice || `本周已排期 ${visible.length} 项日程。`}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-5">
          {WEEK_DAYS.map(day => {
            const dayEvents = visible
              .filter(ev => ev.day === day.id)
              .sort((a, b) => a.startMin - b.startMin)
            const totalHours = Math.round(dayEvents.reduce((acc, ev) => acc + (ev.endMin - ev.startMin), 0) / 6) / 10
            return (
              <div
                key={day.id}
                data-day-col={day.id}
                className="flex flex-col rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-3.5"
              >
                <div className="flex items-baseline justify-between border-b border-border pb-2.5">
                  <div>
                    <h3 className="text-sm font-strong text-foreground">{day.label}</h3>
                    <span className="font-numeric text-xs text-muted-foreground tabular-nums">{day.date}</span>
                  </div>
                  <span className="font-numeric text-xs text-muted-foreground tabular-nums">{totalHours}h</span>
                </div>

                {dayEvents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">暂无安排</p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2.5">
                    {dayEvents.map(ev => {
                      const active = ev.id === s.selectedEventId
                      const meta = CATEGORY_META[ev.category]
                      return (
                        <li key={ev.id} data-event-id={ev.id}>
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => dispatch({ type: 'select-event', id: ev.id })}
                            className={`w-full cursor-pointer rounded-lg border-(length:--surface-border-width) bg-card p-3 text-left text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none ${
                              active ? 'border-primary' : 'border-border'
                            } ${FOCUS}`}
                          >
                            <span className={`inline-block rounded-sm px-1.5 py-0.5 text-xs font-strong ${meta.tone}`}>
                              {meta.label}
                            </span>
                            <p className="mt-1.5 text-sm font-strong text-foreground">{ev.title}</p>
                            <p className="mt-1 inline-flex items-center gap-1 font-numeric text-xs text-muted-foreground tabular-nums">
                              <Clock aria-hidden className="size-3.5" />
                              {formatMinutes(ev.startMin)}–{formatMinutes(ev.endMin)}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{ev.location}</p>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
        </div>

        {selected && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-(length:--surface-border-width) border-border bg-card px-4 py-3 text-card-foreground">
            <div className="text-sm">
              <span className="font-strong text-foreground">已选日程：{selected.title}</span>
              <span className="ml-2 font-numeric text-xs text-muted-foreground tabular-nums">
                {WEEK_DAYS.find(d => d.id === selected.day)?.label} {formatMinutes(selected.startMin)}–{formatMinutes(selected.endMin)} · {selected.location}
              </span>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'remove-event', id: selected.id })}
              className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md px-3 text-xs font-strong text-destructive transition-colors hover:bg-accent motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <Trash2 aria-hidden className="size-3.5" />
              取消该日程
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
