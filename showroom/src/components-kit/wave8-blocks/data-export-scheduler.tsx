import { useEffect, useId, useReducer } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle, Play } from 'lucide-react'

export type Format = 'csv' | 'xlsx' | 'json'
export type Frequency = 'daily' | 'weekly' | 'monthly'
export type FieldId = 'id' | 'visit' | 'pet' | 'dept' | 'fee' | 'owner' | 'phone' | 'address'
export type FieldDef = { id: FieldId; label: string; /** 有这一项表示属于个人信息，导出时可以脱敏 */ mask?: (value: string) => string; /** 每行大约占用的字节数 */ bytes: number }

export const FORMATS: Record<Format, { label: string; hint: string; overhead: number }> = {
  csv: { label: 'CSV', hint: '体积最小，适合导入其他系统', overhead: 1 },
  xlsx: { label: 'Excel', hint: '可直接打开查看', overhead: 1.3 },
  json: { label: 'JSON', hint: '带字段名，适合程序读取', overhead: 2.2 }
}
export const FREQUENCIES: Record<Frequency, string> = { daily: '每天', weekly: '每周', monthly: '每月' }
export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
export const MONTH_DAYS = [1, 10, 20, 28]

export const FIELDS: FieldDef[] = [
  { id: 'id', label: '就诊编号', bytes: 9 },
  { id: 'visit', label: '就诊时间', bytes: 17 },
  { id: 'pet', label: '宠物', bytes: 12 },
  { id: 'dept', label: '科室', bytes: 10 },
  { id: 'fee', label: '费用', bytes: 8 },
  { id: 'owner', label: '主人姓名', bytes: 10, mask: v => v.slice(0, 1) + '*'.repeat(Math.max(1, v.length - 1)) },
  { id: 'phone', label: '手机号', bytes: 12, mask: v => (v.length < 8 ? '*'.repeat(v.length) : `${v.slice(0, 3)}****${v.slice(-4)}`) },
  { id: 'address', label: '住址', bytes: 42, mask: v => `${/^.+?[区县]/.exec(v)?.[0] ?? ''}***` }
]
export const SAMPLE: Record<FieldId, string>[] = [
  { id: 'V-28817', visit: '07-21 09:20', pet: '豆包，柯基', dept: '骨科', fee: '486.00', owner: '周予白', phone: '13800005521', address: '杭州市拱墅区小河路 18 号' },
  { id: 'V-28818', visit: '07-21 09:45', pet: '年糕，短毛猫', dept: '口腔科', fee: '320.00', owner: '苏禾', phone: '13900007304', address: '杭州市西湖区文二路 206 号' }
]
export const ROWS_PER_RUN = 1284

/** 演示用的当前时刻：2026 年 7 月 21 日，周二，14:05。用 UTC 计算，避开运行环境的时区 */
export const NOW = Date.UTC(2026, 6, 21, 14, 5)

export type Schedule = { frequency: Frequency; weekday: number; monthDay: number; time: string }
/** 严格晚于当前时刻的下一次执行 */
export function nextRun(s: Schedule, now = NOW) {
  const [h, m] = s.time.split(':').map(Number)
  const from = new Date(now)
  for (let i = 0; i <= 62; i++) {
    const at = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + i, h, m))
    const due = s.frequency === 'daily' || (s.frequency === 'weekly' ? at.getUTCDay() === s.weekday : at.getUTCDate() === s.monthDay)
    if (due && at.getTime() > now) return at.getTime()
  }
  return now
}
export function formatTime(ms: number, weekday = false) {
  const d = new Date(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日${weekday ? `（${WEEKDAYS[d.getUTCDay()]}）` : ''} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`
}

export type Run = { id: number; at: number; trigger: 'schedule' | 'trial'; format: Format; rows: number; size: number; error?: string }
export type SchedulerState = {
  enabled: boolean
  format: Format
  schedule: Schedule
  included: FieldId[]
  masked: FieldId[]
  /** 正在试跑时，锁定开始那一刻的配置 */
  running: { format: Format; size: number } | null
  history: Run[]
  failedOnly: boolean
}
export type SchedulerAction =
  | { type: 'enabled' }
  | { type: 'format'; value: Format }
  | { type: 'schedule'; value: Partial<Schedule> }
  | { type: 'include'; id: FieldId }
  | { type: 'mask'; id: FieldId }
  | { type: 'run' }
  | { type: 'finish' }
  | { type: 'failed-only' }

const at = (day: number, h: number, m: number) => Date.UTC(2026, 6, day, h, m)
export const initialSchedulerState: SchedulerState = {
  enabled: true, format: 'csv', running: null, failedOnly: false,
  schedule: { frequency: 'daily', weekday: 1, monthDay: 1, time: '06:30' },
  included: ['id', 'visit', 'pet', 'dept', 'fee', 'owner', 'phone'],
  masked: ['owner', 'phone', 'address'],
  history: [
    { id: 4, at: at(21, 6, 30), trigger: 'schedule', format: 'csv', rows: 1284, size: 100152 },
    { id: 3, at: at(20, 6, 30), trigger: 'schedule', format: 'csv', rows: 0, size: 0, error: '接收服务器拒绝连接，已重试 3 次' },
    { id: 2, at: at(19, 6, 30), trigger: 'schedule', format: 'csv', rows: 1530, size: 119340 },
    { id: 1, at: at(18, 6, 30), trigger: 'schedule', format: 'csv', rows: 1498, size: 116844 }
  ]
}

export const estimateSize = (s: Pick<SchedulerState, 'format' | 'included'>) =>
  Math.round(FIELDS.filter(f => s.included.includes(f.id)).reduce((n, f) => n + f.bytes, 0) * ROWS_PER_RUN * FORMATS[s.format].overhead)
export const formatSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`)
/** 会以明文导出的个人信息 */
export const exposedFields = (s: Pick<SchedulerState, 'included' | 'masked'>) => FIELDS.filter(f => f.mask && s.included.includes(f.id) && !s.masked.includes(f.id))
export const cellOf = (f: FieldDef, value: string, masked: FieldId[]) => (f.mask && masked.includes(f.id) ? f.mask(value) : value)

const flip = (list: FieldId[], id: FieldId) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])

export function schedulerReducer(s: SchedulerState, a: SchedulerAction): SchedulerState {
  switch (a.type) {
    case 'enabled': return { ...s, enabled: !s.enabled }
    case 'format': return { ...s, format: a.value }
    case 'schedule':
      // 时间输入框被清空时保留原值，计划里始终有一个有效时间
      if (a.value.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.value.time)) return s
      return { ...s, schedule: { ...s.schedule, ...a.value } }
    // 重新勾选个人信息时恢复脱敏，明文导出必须是明确的选择
    case 'include': return { ...s, included: flip(s.included, a.id), masked: s.masked.includes(a.id) || !FIELDS.find(f => f.id === a.id)?.mask ? s.masked : [...s.masked, a.id] }
    case 'mask': return { ...s, masked: flip(s.masked, a.id) }
    case 'run': return s.running || s.included.length === 0 ? s : { ...s, running: { format: s.format, size: estimateSize(s) } }
    case 'finish': {
      if (!s.running) return s
      const run: Run = { id: s.history[0].id + 1, at: NOW, trigger: 'trial', format: s.running.format, rows: ROWS_PER_RUN, size: s.running.size }
      return { ...s, running: null, failedOnly: false, history: [run, ...s.history] }
    }
    case 'failed-only': return { ...s, failedOnly: !s.failedOnly }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }
const SELECT = `h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`
const CHECK = `size-4 shrink-0 cursor-pointer accent-primary ${FOCUS}`
const SEGMENT = 'relative inline-flex h-control-md cursor-pointer items-center px-4 text-sm has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-md:min-h-touch'

export function DataExportScheduler({ defaultState = initialSchedulerState }: { defaultState?: SchedulerState }) {
  const id = useId()
  const [s, dispatch] = useReducer(schedulerReducer, defaultState)
  const columns = FIELDS.filter(f => s.included.includes(f.id))
  const exposed = exposedFields(s)
  const history = s.failedOnly ? s.history.filter(r => r.error) : s.history
  const [latest] = s.history

  useEffect(() => {
    if (!s.running) return
    const timer = setTimeout(() => dispatch({ type: 'finish' }), 1200)
    return () => clearTimeout(timer)
  }, [s.running])

  return (
    <section aria-label="定时数据导出" className="@container bg-background text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 pb-6 @3xl:px-8">
        <div className="min-w-0">
          <h2 className="text-2xl" style={HEADING}>就诊记录定时导出</h2>
          <p data-next={s.enabled ? nextRun(s.schedule) : 'paused'} className="mt-1 text-muted-foreground">{s.enabled ? `下一次在 ${formatTime(nextRun(s.schedule), true)}，发往总部数据服务器` : '已暂停，不会自动导出'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch">
            <input type="checkbox" role="switch" checked={s.enabled} onChange={() => dispatch({ type: 'enabled' })} className={CHECK} />按计划自动导出
          </label>
          <button type="button" aria-disabled={s.running !== null || columns.length === 0} onClick={() => dispatch({ type: 'run' })} className={`inline-flex h-control-lg cursor-pointer items-center gap-2 rounded-md bg-primary px-5 font-strong text-primary-foreground transition-colors hover:bg-primary/88 aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
            {s.running ? <LoaderCircle aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{s.running ? '正在试跑' : '立即试跑'}
          </button>
        </div>
      </header>
      <p role="status" className="sr-only">{s.running ? '正在试跑' : latest.trigger === 'trial' ? `试跑完成，导出 ${latest.rows} 行` : ''}</p>

      <div className="grid grid-cols-1 border-t border-border @4xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 px-5 py-6 @3xl:px-8 @4xl:col-span-5">
          <fieldset className="min-w-0">
            <legend className="text-lg" style={HEADING}>什么时候导出</legend>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div role="group" aria-label="频率" className="flex overflow-hidden rounded-md border border-input">
                {(Object.keys(FREQUENCIES) as Frequency[]).map(f => (
                  <label key={f} className={SEGMENT}>
                    <input type="radio" name={`${id}-frequency`} checked={s.schedule.frequency === f} onChange={() => dispatch({ type: 'schedule', value: { frequency: f } })} className="sr-only" />{FREQUENCIES[f]}
                  </label>
                ))}
              </div>
              {s.schedule.frequency === 'weekly' && (
                <label className="text-sm"><span className="sr-only">星期</span>
                  <select value={s.schedule.weekday} onChange={e => dispatch({ type: 'schedule', value: { weekday: Number(e.target.value) } })} className={SELECT}>
                    {[1, 2, 3, 4, 5, 6, 0].map(d => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}
                  </select>
                </label>
              )}
              {s.schedule.frequency === 'monthly' && (
                <label className="text-sm"><span className="sr-only">日期</span>
                  <select value={s.schedule.monthDay} onChange={e => dispatch({ type: 'schedule', value: { monthDay: Number(e.target.value) } })} className={SELECT}>
                    {MONTH_DAYS.map(d => <option key={d} value={d}>{d} 日</option>)}
                  </select>
                </label>
              )}
              <label className="text-sm"><span className="sr-only">时间</span>
                <input type="time" required value={s.schedule.time} onChange={e => dispatch({ type: 'schedule', value: { time: e.target.value } })} className={`${SELECT} font-numeric tabular-nums`} />
              </label>
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="text-lg" style={HEADING}>导出成什么格式</legend>
            <div className="mt-3 divide-y divide-border border-y border-border">
              {(Object.keys(FORMATS) as Format[]).map(f => (
                <label key={f} className="flex cursor-pointer items-center gap-3 py-2.5 text-sm max-md:min-h-touch">
                  <input type="radio" name={`${id}-format`} checked={s.format === f} onChange={() => dispatch({ type: 'format', value: f })} className={CHECK} />
                  <span className="w-14 shrink-0 font-strong">{FORMATS[f].label}</span><span className="min-w-0 text-muted-foreground">{FORMATS[f].hint}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <h3 className="text-lg" style={HEADING}>包含哪些字段</h3>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {FIELDS.map(f => {
                const on = s.included.includes(f.id)
                return (
                  <li key={f.id} data-field={f.id} className="flex items-center justify-between gap-4 text-sm">
                    <label className="flex flex-1 cursor-pointer items-center gap-3 py-2.5 max-md:min-h-touch">
                      <input type="checkbox" checked={on} onChange={() => dispatch({ type: 'include', id: f.id })} className={CHECK} />{f.label}
                    </label>
                    {f.mask && (
                      <label className={`flex items-center gap-2 py-2.5 max-md:min-h-touch ${on ? 'cursor-pointer' : 'cursor-not-allowed text-muted-foreground'}`}>
                        <input type="checkbox" disabled={!on} checked={on && s.masked.includes(f.id)} onChange={() => dispatch({ type: 'mask', id: f.id })} className={CHECK} /><span className="sr-only">{f.label}</span>脱敏
                      </label>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        <div className="min-w-0 border-border bg-card px-5 py-6 text-card-foreground @max-4xl:border-t @3xl:px-8 @4xl:col-span-7 @4xl:border-l">
          <h3 className="text-lg" style={HEADING}>收到的文件长这样</h3>
          {columns.length === 0 ? <p data-empty="true" className="mt-3 text-sm text-destructive">至少选择一个字段才能导出。</p> : (
            <>
              <div tabIndex={0} role="group" aria-label="文件预览，可左右滚动" className={`mt-3 overflow-x-auto rounded-md border border-border bg-background text-foreground ${FOCUS}`}>
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <caption className="sr-only">前 2 行示例</caption>
                  <thead><tr className="border-b border-border">{columns.map(f => <th key={f.id} scope="col" className="px-3 py-2 font-strong">{f.label}</th>)}</tr></thead>
                  <tbody>{SAMPLE.map(row => <tr key={row.id} className="border-b border-border last:border-b-0">{columns.map(f => <td key={f.id} className="px-3 py-2 font-numeric tabular-nums">{cellOf(f, row[f.id], s.masked)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">每次约 {ROWS_PER_RUN.toLocaleString('en-US')} 行，{formatSize(estimateSize(s))}</p>
              <p role="status" data-exposed={exposed.length} className={`mt-2 flex items-start gap-1.5 text-sm ${exposed.length ? 'text-destructive' : 'text-success'}`}>
                {exposed.length ? <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> : <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />}
                {exposed.length ? `${exposed.map(f => f.label).join('、')}会以明文导出` : '没有明文的个人信息'}
              </p>
            </>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg" style={HEADING}>导出记录</h3>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch"><input type="checkbox" checked={s.failedOnly} onChange={() => dispatch({ type: 'failed-only' })} className={CHECK} />只看失败</label>
          </div>
          <table className="mt-2 w-full border-collapse text-left text-sm">
            <caption className="sr-only">最近的导出记录</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-3 font-strong">时间</th>
                <th scope="col" className="py-2 pr-3 font-strong">结果</th>
                <th scope="col" className="hidden py-2 pr-3 font-strong @2xl:table-cell">触发方式</th>
                <th scope="col" className="hidden py-2 pr-3 font-strong @2xl:table-cell">格式</th>
                <th scope="col" className="py-2 text-right font-strong">大小</th>
              </tr>
            </thead>
            <tbody>
              {history.map(r => (
                <tr key={r.id} data-run={r.id} data-trigger={r.trigger} className="border-b border-border align-top">
                  <td className="py-2.5 pr-3 font-numeric tabular-nums">{formatTime(r.at)}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`font-strong ${r.error ? 'text-destructive' : 'text-success'}`}>{r.error ? '失败' : '成功'}</span>
                    <span className="block text-muted-foreground">{r.error ?? `${r.rows.toLocaleString('en-US')} 行`}{r.trigger === 'trial' && <span className="@2xl:hidden">，试跑</span>}</span>
                  </td>
                  <td className="hidden py-2.5 pr-3 @2xl:table-cell">{r.trigger === 'trial' ? '手动试跑' : '按计划'}</td>
                  <td className="hidden py-2.5 pr-3 @2xl:table-cell">{FORMATS[r.format].label}</td>
                  <td className="py-2.5 text-right font-numeric whitespace-nowrap tabular-nums">{r.error ? '无文件' : formatSize(r.size)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
