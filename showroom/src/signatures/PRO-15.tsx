import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, CalendarRange, Download, Filter, TrendingUp } from 'lucide-react'
import { Button } from '../components/ui/button'
import { cn } from '../lib/cn'

type Period = '7d' | '30d' | '90d'
const PERIODS: { id: Period; label: string; k: number }[] = [
  { id: '7d', label: '近 7 天', k: 0.25 },
  { id: '30d', label: '近 30 天', k: 1 },
  { id: '90d', label: '近 90 天', k: 2.9 }
]

const STROKE = ['stroke-chart-1', 'stroke-chart-2', 'stroke-chart-3', 'stroke-chart-4', 'stroke-chart-5']
const BG = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5']
const CHANNELS = ['自然搜索', '付费投放', '内容社区', '合作伙伴', '直接访问']
const HEAT = ['bg-chart-1/10', 'bg-chart-1/25', 'bg-chart-1/40', 'bg-chart-1/60', 'bg-chart-1/80', 'bg-chart-1']
const COHORTS = [
  ['11月 第1周', 1842, [100, 46, 34, 29, 26, 24]],
  ['11月 第2周', 2016, [100, 49, 37, 31, 28, 25]],
  ['11月 第3周', 1958, [100, 52, 39, 33, 29]],
  ['11月 第4周', 2210, [100, 55, 41, 35]],
  ['12月 第1周', 2384, [100, 58, 44]],
  ['12月 第2周', 2531, [100, 61]]
] as const

const wave = (seed: number, n: number, base: number) => Array.from({ length: n }, (_, i) => base * (1 + 0.18 * Math.sin(i / 2.2 + seed) + i * 0.012 + 0.06 * Math.cos(i * 1.7 + seed * 3)))

export default function GrowthBiBoard() {
  const [period, setPeriod] = useState<Period>('30d')
  const [hidden, setHidden] = useState<number[]>([])
  const [hover, setHover] = useState<number | null>(null)
  const p = PERIODS.find(x => x.id === period)!
  const N = period === '7d' ? 7 : period === '30d' ? 30 : 13

  const series = useMemo(() => CHANNELS.map((_, k) => wave(k + p.k, N, [420, 300, 220, 140, 90][k] * (period === '90d' ? 7 : 1))), [N, p.k, period])
  const totals = series.map(s => s.reduce((a, b) => a + b, 0))
  const max = Math.max(...series.filter((_, k) => !hidden.includes(k)).flat(), 1)

  const kpis = [
    { label: '新增注册', value: Math.round(totals.reduce((a, b) => a + b, 0)).toLocaleString('zh-CN'), delta: 12.4 },
    { label: '激活率', value: `${(38.2 + p.k).toFixed(1)}%`, delta: 2.1 },
    { label: '付费转化', value: `${(6.8 + p.k * 0.3).toFixed(2)}%`, delta: -0.4 },
    { label: 'MRR', value: `¥${(1.86 * (1 + p.k * 0.04)).toFixed(2)}M`, delta: 8.7 }
  ]
  const funnel = [
    { label: '访问', v: 186_400 * p.k },
    { label: '注册', v: 24_120 * p.k },
    { label: '激活', v: 9_340 * p.k },
    { label: '首次付费', v: 1_642 * p.k },
    { label: '续费', v: 1_108 * p.k }
  ]

  const W = 640, H = 200
  const x = (i: number) => (i / (N - 1)) * W
  const y = (v: number) => H - (v / max) * (H - 10)

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background p-4 text-foreground lg:p-6">
      <header className="mb-5 flex flex-wrap items-end gap-3">
        <div>
          <h1 className="sr-h text-2xl">增长分析</h1>
          <p className="text-sm text-muted-foreground">数据更新于 12 月 15 日 08:00 · 口径：自然日</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="sr-card flex p-1">
            {PERIODS.map(x => (
              <button key={x.id} type="button" aria-pressed={period === x.id} onClick={() => { setPeriod(x.id); setHover(null) }}
                className={cn('rounded-md px-3 py-1 text-sm', period === x.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {x.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm"><CalendarRange className="size-4" aria-hidden />自定义</Button>
          <Button variant="ghost" size="sm"><Download className="size-4" aria-hidden />导出</Button>
        </div>
      </header>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map(k => (
          <div key={k.label} className="sr-card min-w-0 p-4 sm:p-5">
            <div className="text-sm text-muted-foreground">{k.label}</div>
            <div className="sr-h sr-num mt-2 text-3xl sm:text-4xl lg:text-5xl">{k.value}</div>
            <div className={cn('mt-2 flex items-center gap-1 text-sm', k.delta >= 0 ? 'text-success' : 'text-destructive')}>
              {k.delta >= 0 ? <ArrowUpRight className="size-4" aria-hidden /> : <ArrowDownRight className="size-4" aria-hidden />}
              <span className="sr-num">{k.delta > 0 ? '+' : ''}{k.delta}%</span><span className="text-muted-foreground">环比</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="sr-card min-w-0 p-5" aria-label="分渠道新增">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-1.5 font-strong"><TrendingUp className="size-4 text-primary" aria-hidden />分渠道新增注册</h2>
            <div className="ml-auto flex flex-wrap gap-1">
              {CHANNELS.map((c, k) => (
                <button key={c} type="button" aria-pressed={!hidden.includes(k)} onClick={() => setHidden(h => (h.includes(k) ? h.filter(x => x !== k) : [...h, k]))}
                  className={cn('flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs hover:bg-muted', hidden.includes(k) && 'opacity-40')}>
                  <span className={cn('size-2 rounded-full', BG[k])} />{c}
                </button>
              ))}
            </div>
          </div>
          <svg viewBox={`0 0 ${W} ${H + 4}`} className="w-full" role="img" aria-label="分渠道新增折线图" onMouseLeave={() => setHover(null)}>
            {[0.25, 0.5, 0.75, 1].map(g => <line key={g} x1="0" x2={W} y1={H - g * (H - 10)} y2={H - g * (H - 10)} className="stroke-border" />)}
            {series.map((s, k) => hidden.includes(k) ? null : (
              <path key={k} d={s.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')} fill="none" className={STROKE[k]} strokeWidth="2.5" strokeLinejoin="round" />
            ))}
            {Array.from({ length: N }, (_, i) => (
              <rect key={i} x={x(i) - W / N / 2} y="0" width={W / N} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
            ))}
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} className="stroke-muted-foreground" strokeDasharray="3 3" />}
          </svg>
          <div className="mt-2 flex min-h-6 flex-wrap gap-x-4 gap-y-1 text-xs">
            {hover !== null ? (
              <>
                <span className="text-muted-foreground">第 {hover + 1} {period === '90d' ? '周' : '天'}</span>
                {series.map((s, k) => !hidden.includes(k) && <span key={k} className="flex items-center gap-1"><span className={cn('size-2 rounded-full', BG[k])} />{CHANNELS[k]} <span className="sr-num">{Math.round(s[hover])}</span></span>)}
              </>
            ) : <span className="text-muted-foreground">悬停图表查看当日分渠道数值 · 点击图例切换渠道</span>}
          </div>
        </section>

        <section className="sr-card p-5" aria-label="转化漏斗">
          <h2 className="mb-4 flex items-center gap-1.5 font-strong"><Filter className="size-4 text-primary" aria-hidden />转化漏斗</h2>
          <ol className="space-y-3">
            {funnel.map((f, i) => {
              const pct = (f.v / funnel[0].v) * 100
              return (
                <li key={f.label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{f.label}</span>
                    <span className="sr-num">{Math.round(f.v).toLocaleString('zh-CN')}
                      {i > 0 && <span className="ml-2 text-xs text-muted-foreground">{((f.v / funnel[i - 1].v) * 100).toFixed(1)}%</span>}
                    </span>
                  </div>
                  <div className="h-6 overflow-hidden rounded-md bg-muted">
                    <div className={cn('h-full rounded-md transition-all', BG[i])} style={{ width: `${Math.max(pct, 2)}%` }} />
                  </div>
                </li>
              )
            })}
          </ol>
          <p className="mt-4 text-xs text-muted-foreground">访问 → 续费 整体转化 <span className="sr-num font-strong text-foreground">{((funnel[4].v / funnel[0].v) * 100).toFixed(2)}%</span></p>
        </section>

        <section className="sr-card min-w-0 p-5 xl:col-span-2" aria-label="留存热力表">
          <div className="mb-3 flex items-center">
            <h2 className="font-strong">周留存（按注册周分组）</h2>
            <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              低{HEAT.map(h => <span key={h} className={cn('size-3 rounded-sm', h)} />)}高
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-normal">注册周</th><th className="py-2 pr-3 text-right font-normal">用户数</th>
                  {[0, 1, 2, 3, 4, 5].map(w => <th key={w} className="px-1 py-2 text-center font-normal">第 {w} 周</th>)}
                </tr>
              </thead>
              <tbody>
                {COHORTS.map(([name, n, vals]) => (
                  <tr key={name}>
                    <td className="py-1 pr-3 whitespace-nowrap">{name}</td>
                    <td className="sr-num py-1 pr-3 text-right text-muted-foreground">{n.toLocaleString('zh-CN')}</td>
                    {[0, 1, 2, 3, 4, 5].map(w => {
                      const v = vals[w]
                      const lvl = v === undefined ? -1 : v >= 100 ? 5 : v >= 55 ? 4 : v >= 45 ? 3 : v >= 35 ? 2 : v >= 28 ? 1 : 0
                      return (
                        <td key={w} className="p-0.5">
                          <div className={cn('sr-num rounded-sm py-1.5 text-center text-xs', lvl < 0 ? 'bg-muted/40' : HEAT[lvl], lvl >= 4 && 'text-primary-foreground')}>
                            {v === undefined ? '' : `${v}%`}
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
