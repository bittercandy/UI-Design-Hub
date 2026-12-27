import { useEffect, useState } from 'react'

const tasks = [
  { name: '接口设计', owner: '顾言', start: 1, end: 12 },
  { name: '服务迁移', owner: '许遇', start: 8, end: 33 },
  { name: '压力测试', owner: '叶舒', start: 29, end: 44 },
  { name: '灰度发布', owner: '周舟', start: 43, end: 54 },
  { name: '正式上线', owner: '林青', start: 55, end: 55 },
]
const dateLabel = (day: number) => day <= 28 ? '2 月 ' + day + ' 日' : '3 月 ' + (day - 28) + ' 日'

export function GanttMiniBar() {
  const [weekly, setWeekly] = useState(true)
  const [task, select] = useState(tasks[1])
  const ticks = weekly ? Array.from({ length: 8 }, (_, i) => 'W' + (i + 1)) : ['2 月', '3 月']
  return <section className="w5-ops" aria-label="发布甘特图">
    <div className="ops-row"><strong>迁移排期</strong>
      <div className="ops-group">{['周', '月'].map((label, i) =>
        <button type="button" key={label} aria-pressed={weekly === (i === 0)}
          onClick={() => setWeekly(i === 0)}>{label}</button>)}</div>
    </div>
    <small>2027 年 2 月 1 日至 3 月 28 日 · ◆ 里程碑</small>
    <div className="ops-plan">
      <div className="ops-axis"><span>任务</span>{ticks.map(t => <span key={t}>{t}</span>)}</div>
      {tasks.map(item => <button type="button" key={item.name} aria-pressed={task === item}
        onClick={() => select(item)}>
        <span>{item.name}</span>
        <span className="ops-track" aria-hidden="true">
          {ticks.map((t, i) => <i key={t} style={{ gridColumn: 1 + i * (weekly ? 7 : 28) }} />)}
          <b data-marker={item.start === item.end}
            style={{ gridColumn: item.start + ' / ' + (item.end + 1) }} />
        </span>
      </button>)}
    </div>
    <output aria-live="polite">{task.name} · {task.owner} · {dateLabel(task.start)}
      {task.start === task.end ? ' · 里程碑' : '至' + dateLabel(task.end) + ' · ' + (task.end - task.start + 1) + ' 天'}
    </output>
  </section>
}

const modes = ['每小时', '每天', '每周', '每月'] as const
const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const pad = (n: number) => String(n).padStart(2, '0')
type Schedule = { mode: typeof modes[number], minute: number, hour: number, weekday: number, day: number }

// 固定 UTC+8，以 UTC 日历读写平移后的时间，避免受宿主时区和夏令时影响。
export function describeSchedule({ mode, minute, hour, weekday, day }: Schedule, now: number) {
  if (day < 1 || day > 31 || !Number.isInteger(day) || !weekdays[weekday]) throw new RangeError('无效的日期或星期')
  const hourly = mode === '每小时'
  const weekly = mode === '每周'
  const monthly = mode === '每月'
  const cron = [minute, hourly ? '*' : hour, monthly ? day : '*', '*', weekly ? weekday : '*'].join(' ')
  const rule = mode + (weekly ? weekdays[weekday].slice(1) : monthly ? day + ' 日' : '') +
    (hourly ? '第 ' + pad(minute) + ' 分' : ' ' + pad(hour) + ':' + pad(minute))
  const local = now + 8 * 3600000
  const next = new Date(local)
  next.setUTCHours(hourly ? next.getUTCHours() : hour, minute, 0, 0)
  if (hourly && next.getTime() <= local) next.setUTCHours(next.getUTCHours() + 1)
  // 按自然日跳过不存在的月末日期，例如 2 月 31 日。
  while (next.getTime() <= local || (weekly && next.getUTCDay() !== weekday) ||
    (monthly && next.getUTCDate() !== day)) next.setUTCDate(next.getUTCDate() + 1)
  return { cron, rule, next: next.toISOString().slice(0, 16).replace('T', ' ') }
}

export function CronSchedulePicker() {
  const [schedule, setSchedule] = useState<Schedule>({ mode: '每天', hour: 9, minute: 30, weekday: 1, day: 1 })
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    // 与 Cron 的整分钟边界对齐，避免已到期的时刻仍显示为下次运行。
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, now + 60000 - now % 60000 - Date.now()))
    return () => clearTimeout(timer)
  }, [now])
  const { mode } = schedule
  const { cron, rule, next } = describeSchedule(schedule, now)
  function field(key: Exclude<keyof Schedule, 'mode'>, label: string, count: number) {
    return <label>{label}<select aria-label={label} value={schedule[key]}
      onChange={event => setSchedule({ ...schedule, [key]: Number(event.currentTarget.value) })}>
      {Array.from({ length: count }, (_, i) => {
        const n = key === 'day' ? i + 1 : i
        return <option key={n} value={n}>{key === 'weekday' ? weekdays[n] : pad(n)}</option>
      })}
    </select></label>
  }
  return <section className="w5-ops" aria-label="Cron 定时任务">
    <div className="ops-group">{modes.map(item =>
      <button type="button" key={item} aria-pressed={item === mode}
        onClick={() => setSchedule({ ...schedule, mode: item })}>{item}</button>)}</div>
    <div className="ops-group">
      {mode === '每周' && field('weekday', '星期', 7)}
      {mode === '每月' && field('day', '日期', 31)}
      {mode !== '每小时' && field('hour', '小时', 24)}
      {field('minute', '分钟', 60)}
    </div>
    <div className="ops-row"><code>{cron}</code><small>{rule}</small></div>
    <output>下次运行 · 北京时间 {next}</output>
    {mode === '每月' && schedule.day > 28 && <small>当月没有该日期时跳过。</small>}
  </section>
}
