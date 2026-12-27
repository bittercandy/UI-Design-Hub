import { useId, useState, type KeyboardEvent } from 'react'
import { Star } from 'lucide-react'

export function segments(percent: number) {
  return Array.from({ length: 10 }, (_, i) => Math.max(0, Math.min(100, (percent - i * 10) * 10)))
}

export function ProgressRing() {
  const [percent, setPercent] = useState(68)
  const progress = { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent }
  return <div className="w2-data">
    <div className="w2-row">
      <div {...progress} className="w2-ring" aria-label="环形进度">
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="35" />
          <circle cx="40" cy="40" r="35" pathLength="100" strokeDasharray="100"
            strokeDashoffset={100 - percent} />
        </svg>
        <strong>{percent}%</strong>
      </div>
      <div className="w2-bars">
        <strong>特刊导出</strong>
        <div {...progress} className="w2-track" aria-label="线性进度">
          <span style={{ width: percent + '%' }} />
        </div>
        <div {...progress} className="w2-segments" aria-label="分段进度">
          {segments(percent).map((value, i) => <div key={i} className="w2-track">
            <span style={{ width: value + '%' }} />
          </div>)}
        </div>
      </div>
    </div>
    <label>调整进度
      <input type="range" min="0" max="100" value={percent} aria-valuetext={percent + '%'}
        onChange={e => setPercent(e.target.valueAsNumber)} />
    </label>
  </div>
}

type Range = { low: number, high: number, step: number }
export function changeRange(range: Range, key: keyof Range, value: number): Range {
  const step = key === 'step' ? value : range.step
  const snap = (n: number) => Math.min(100, Math.max(0, Math.round(n / step) * step))
  const low = snap(key === 'low' ? value : range.low)
  const high = snap(key === 'high' ? value : range.high)
  if (key === 'high') return { step, low, high: Math.max(high, low + step) }
  const end = Math.max(high, step)
  return { step, low: Math.min(low, end - step), high: end }
}

export function SliderRange() {
  const [{ low, high, step }, setRange] = useState({ low: 20, high: 80, step: 5 })
  const update = (key: keyof Range, value: number) => setRange(prev => changeRange(prev, key, value))
  return <div className="w2-data">
    <div className="w2-row">
      <output>选取范围　{low} – {high}</output>
      <label>步长 <select value={step} onChange={e => update('step', Number(e.target.value))}>
        {[1, 5, 10].map(n => <option key={n}>{n}</option>)}
      </select></label>
    </div>
    <div className="w2-range" role="group" aria-label="选取范围">
      <div className="w2-track">
        <span style={{ marginLeft: low + '%', width: (high - low) + '%' }} />
      </div>
      <input type="range" aria-label="下限" min="0" max="100" step={step} value={low}
        aria-valuemax={high - step} onChange={e => update('low', e.target.valueAsNumber)} />
      <input type="range" aria-label="上限" min="0" max="100" step={step} value={high}
        aria-valuemin={low + step} onChange={e => update('high', e.target.valueAsNumber)} />
    </div>
    <div className="w2-row"><span>0</span><span>100</span></div>
  </div>
}

const comments = ['很不满意', '不太满意', '尚可', '满意', '非常满意']
export function ratingText(score: number) {
  return score + ' 星 · ' + comments[Math.ceil(score) - 1]
}

export function RatingStars() {
  const id = useId()
  const [score, setScore] = useState(3.5)
  function jump(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const radios = e.currentTarget.closest('fieldset')?.querySelectorAll('input')
    const index = e.key === 'Home' ? 0 : 9
    radios?.[index].focus()
    setScore((index + 1) / 2)
  }
  return <div className="w2-data">
    <fieldset className="w2-stars">
      <legend>本期阅读体验如何？</legend>
      {Array.from({ length: 10 }, (_, i) => {
        const value = (i + 1) / 2
        return <label key={value} data-filled={value <= score}>
          <input type="radio" name={id} value={value} checked={score === value} aria-label={value + ' 星'}
            onKeyDown={jump} onChange={() => setScore(value)} />
          <Star aria-hidden="true" />
        </label>
      })}
    </fieldset>
    <output>{ratingText(score)}</output>
  </div>
}
