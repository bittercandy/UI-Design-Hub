import { useState } from 'react'
import './number-ticker.css'

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit)

/** 每一位是一列 0–9，靠 translate 滚到目标数字；读屏只拿到终值。 */
export function NumberTicker({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const text = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)
  return (
    <span className="relative inline-block font-numeric tabular-nums">
      <span className="sr-only">{text}</span>
      {/* 位数相同时逐位滚动；位数变化时整组重新滚入，不推移已有数字 */}
      <span key={text.replace(/\d/g, '0')} aria-hidden className="flex">
        {[...text].map((char, i) => /\d/.test(char)
          ? (
              <span key={i} className="nt-window">
                <span className="nt-reel" style={{ translate: `0 calc(${char} * -1lh)` }}>
                  {DIGITS.map(digit => <span key={digit} className="block">{digit}</span>)}
                </span>
              </span>
            )
          : <span key={i}>{char}</span>)}
      </span>
    </span>
  )
}

const PERIODS = [
  { name: '本周', reads: 128460, finished: 28, minutes: 7.2 },
  { name: '上周', reads: 97315, finished: 23, minutes: 6.8 },
  { name: '本月', reads: 436902, finished: 104, minutes: 7.5 }
]

export function NumberTickerDemo() {
  const [index, setIndex] = useState(0)
  const { reads, finished, minutes } = PERIODS[index]
  return (
    <div className="@container text-foreground">
      <div role="group" aria-label="统计周期" className="flex flex-wrap gap-2">
        {PERIODS.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={index === i}
            onClick={() => setIndex(i)}
            className="min-h-control-md cursor-pointer rounded-md border border-border px-3 text-sm outline-offset-2 outline-ring focus-visible:outline-2 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {name}
          </button>
        ))}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-5 @lg:grid-cols-4">
        <div className="col-span-2">
          <dt className="text-sm text-muted-foreground">阅读量</dt>
          <dd className="text-4xl font-strong"><NumberTicker value={reads} /></dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">完成稿件</dt>
          <dd className="text-2xl"><NumberTicker value={finished} /></dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">平均停留（分钟）</dt>
          <dd className="text-2xl"><NumberTicker value={minutes} decimals={1} /></dd>
        </div>
      </dl>
    </div>
  )
}
