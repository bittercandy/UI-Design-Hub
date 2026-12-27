import { useEffect, useId, useState } from 'react'
import { ChevronDown, CircleCheck, Clock, TimerOff, TriangleAlert } from 'lucide-react'

const hold = 90_000

/** 按截止时刻计算剩余毫秒，后台标签页降频后也不会累积误差。 */
export function startCountdown(duration: number, update: (left: number) => void) {
  const deadline = Date.now() + duration
  const timer = setInterval(() => {
    const left = Math.max(0, deadline - Date.now())
    update(left)
    if (!left) clearInterval(timer)
  }, 200)
  return () => clearInterval(timer)
}

export function phaseOf(seconds: number) {
  return seconds <= 0 ? 'ended' : seconds <= 15 ? 'urgent' : seconds <= 60 ? 'soon' : 'normal'
}

export function spoken(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return [minutes && minutes + ' 分', (seconds % 60 || !minutes) && seconds % 60 + ' 秒'].filter(Boolean).join(' ')
}

const phases = {
  normal: { icon: Clock, text: '正在为你保留座位' },
  soon: { icon: Clock, text: '剩余不足 1 分钟' },
  urgent: { icon: TriangleAlert, text: '剩余不足 15 秒，请尽快付款' },
  ended: { icon: TimerOff, text: '保留时间已到，座位已释放' },
}

export function CountdownTimerPill() {
  const [left, setLeft] = useState(hold)
  const [running, setRunning] = useState(false)
  const seconds = Math.ceil(left / 1000)
  const phase = phaseOf(seconds)
  const { icon: Icon, text } = phases[phase]
  const fresh = left === hold

  useEffect(() => {
    if (!running) return
    // left 只作为本次计时的起点，运行中的更新不重启计时器。
    return startCountdown(left, next => {
      setLeft(next)
      if (!next) setRunning(false)
    })
  }, [running])

  return <div className="w6c">
    <div className="w6c-row">
      <div className="w6c-pill" data-phase={phase}>
        <Icon aria-hidden="true" />
        <span>座位保留</span>
        <strong role="timer" aria-label={'剩余 ' + spoken(seconds)}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </strong>
      </div>
      <button type="button" disabled={!left} onClick={() => setRunning(!running)}>
        {running ? '暂停' : fresh || !left ? '开始' : '继续'}
      </button>
      <button type="button" disabled={fresh && !running} onClick={() => {
        setRunning(false)
        setLeft(hold)
      }}>重置</button>
    </div>
    {/* 运行时只在跨过临期阈值时变化，避免逐秒打断读屏。 */}
    <span role="status" className="w6c-note">
      {running || !left ? text : (fresh ? '尚未开始，共 ' : '已暂停，剩余 ') + spoken(seconds)}
    </span>
  </div>
}

const stages = [
  { name: '场地', tasks: ['签订租约', '办理营业执照', '完成消防验收'] },
  { name: '装修', tasks: ['水电改造', '安装吧台', '调试咖啡机', '挂上招牌'] },
  { name: '开业', tasks: ['培训店员', '试营业一天'] },
]
const total = stages.reduce((sum, stage) => sum + stage.tasks.length, 0)

export function MultiStepProgressBar() {
  const [done, setDone] = useState(['签订租约', '办理营业执照', '完成消防验收', '水电改造'])
  const [open, setOpen] = useState<string | null>('装修')
  const id = useId()
  const percent = Math.round(done.length / total * 100)
  const summary = '已完成 ' + done.length + ' / ' + total + ' 项'

  return <div className="w6c">
    <div className="w6c-row">
      <strong>开店筹备</strong>
      <span className="w6c-note">{summary}</span>
      <output className="w6c-end w6c-percent">{percent}%</output>
    </div>
    <div className="w6c-bar" role="progressbar" aria-label="开店筹备总进度" aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={percent} aria-valuetext={percent + '%，' + summary}>
      {stages.map(({ name, tasks }) => <span key={name} style={{ flexGrow: tasks.length }}>
        <i style={{ width: tasks.filter(task => done.includes(task)).length / tasks.length * 100 + '%' }} />
      </span>)}
    </div>
    <ol className="w6c-stages">
      {stages.map(({ name, tasks }, i) => {
        const count = tasks.filter(task => done.includes(task)).length
        const expanded = open === name
        return <li key={name}>
          <button type="button" aria-label={name + '阶段，' + count + ' / ' + tasks.length + ' 项完成'}
            aria-expanded={expanded} aria-controls={id + i} onClick={() => setOpen(expanded ? null : name)}>
            {count === tasks.length ? <CircleCheck className="w6c-done" aria-hidden="true" />
              : <span className="w6c-index" aria-hidden="true">{i + 1}</span>}
            <span>{name}</span>
            <span className="w6c-end w6c-note">{count} / {tasks.length}</span>
            <ChevronDown className="w6c-chevron" aria-hidden="true" />
          </button>
          <div id={id + i} role="group" aria-label={name + '子任务'} hidden={!expanded}>
            {tasks.map(task => <label key={task}>
              <input type="checkbox" aria-label={task} checked={done.includes(task)}
                onChange={() => setDone(done.includes(task) ? done.filter(other => other !== task) : [...done, task])} />
              {task}
            </label>)}
          </div>
        </li>
      })}
    </ol>
  </div>
}
