import { useEffect, useMemo, useState } from 'react'
import { Activity, Anchor, Gauge, Radar, Radio, Satellite, Waves } from 'lucide-react'
import { Badge } from '../components/ui/badge'
import { cn } from '../lib/cn'

type Region = '东海' | '南海' | '黄海' | '远洋'
const REGIONS: Region[] = ['东海', '南海', '黄海', '远洋']

const FILL = ['fill-chart-1', 'fill-chart-2', 'fill-chart-3', 'fill-chart-4', 'fill-chart-5', 'fill-chart-6', 'fill-chart-7', 'fill-chart-8']
const STROKE = ['stroke-chart-1', 'stroke-chart-2', 'stroke-chart-3', 'stroke-chart-4', 'stroke-chart-5', 'stroke-chart-6', 'stroke-chart-7', 'stroke-chart-8']
const BG = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6', 'bg-chart-7', 'bg-chart-8']
const SENSORS = ['温盐深', '浪高', '流速', '溶解氧', '叶绿素', '浊度', '风速', '气压']

const BASE: Record<Region, { vessels: number; buoys: number; uptime: number; seed: number }> = {
  东海: { vessels: 1284, buoys: 96, uptime: 99.4, seed: 3 },
  南海: { vessels: 2047, buoys: 142, uptime: 98.7, seed: 7 },
  黄海: { vessels: 812, buoys: 58, uptime: 99.8, seed: 11 },
  远洋: { vessels: 367, buoys: 31, uptime: 96.2, seed: 17 }
}

const rand = (s: number) => { const x = Math.sin(s * 9301 + 49297) * 233280; return x - Math.floor(x) }
const series = (seed: number, tick: number, k: number) =>
  Array.from({ length: 24 }, (_, i) => 44 - k * 10 + 14 * Math.sin((i + tick * 0.5) / 3.2 + k * 1.4 + seed) + 6 * rand(seed * 31 + k * 7 + i + tick))

export default function OceanCommandDeck() {
  const [region, setRegion] = useState<Region>('东海')
  const [tick, setTick] = useState(0)
  const [live, setLive] = useState(true)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    if (!live) return
    const id = setInterval(() => setTick(t => t + 1), 2000)
    return () => clearInterval(id)
  }, [live])

  const b = BASE[region]
  const vessels = b.vessels + Math.round(rand(b.seed + tick) * 24 - 12)
  const lines = useMemo(() => [0, 1, 2].map(k => series(b.seed, tick, k)), [b.seed, tick])
  const bars = useMemo(() => SENSORS.map((_, k) => 20 + Math.round(rand(b.seed * 13 + k + tick * 0.5) * 80)), [b.seed, tick])
  const share = useMemo(() => {
    const raw = SENSORS.map((_, k) => 1 + rand(b.seed + k * 3))
    const sum = raw.reduce((a, c) => a + c, 0)
    return raw.map(v => v / sum)
  }, [b.seed])

  const W = 560, Hh = 180
  const path = (vs: number[]) => vs.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i / (vs.length - 1)) * W} ${Hh - (v / 80) * Hh}`).join(' ')

  let acc = 0
  const arcs = share.map((s, k) => {
    const a0 = acc * Math.PI * 2 - Math.PI / 2
    acc += s
    const a1 = acc * Math.PI * 2 - Math.PI / 2
    const r = 70, cx = 90, cy = 90
    const large = a1 - a0 > Math.PI ? 1 : 0
    return { k, d: `M${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}` }
  })

  const kpis = [
    { icon: Anchor, label: '在网船舶', value: vessels.toLocaleString('zh-CN'), unit: '艘' },
    { icon: Satellite, label: '浮标阵列', value: String(b.buoys), unit: '座' },
    { icon: Gauge, label: '链路可用率', value: b.uptime.toFixed(1), unit: '%' },
    { icon: Waves, label: '平均浪高', value: (1.2 + rand(b.seed + tick) * 1.6).toFixed(2), unit: 'm' }
  ]

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background p-3 text-foreground lg:p-5">
      <header className="sr-card mb-3 flex flex-wrap items-center gap-3 px-4 py-3">
        <Radar className="size-5 text-primary" aria-hidden />
        <h1 className="sr-h text-lg">海域态势指挥舱</h1>
        <div className="flex gap-1" role="tablist" aria-label="海区">
          {REGIONS.map(r => (
            <button key={r} type="button" role="tab" aria-selected={region === r} onClick={() => setRegion(r)}
              className={cn('rounded-md px-3 py-1 text-sm', region === r ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>{r}</button>
          ))}
        </div>
        <button type="button" onClick={() => setLive(l => !l)} aria-pressed={live} className="ml-auto flex items-center gap-2 text-sm">
          <Radio className={cn('size-4', live ? 'text-success' : 'text-muted-foreground')} aria-hidden />{live ? '实时遥测' : '已暂停'}
        </button>
        <span className="sr-num text-xs text-muted-foreground">T+{String(tick * 2).padStart(4, '0')}s</span>
      </header>

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(k => (
          <div key={k.label} className="sr-card p-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><k.icon className="size-3.5" aria-hidden />{k.label}</div>
            <div className="mt-2 flex items-baseline gap-1"><span className="sr-num text-4xl font-strong lg:text-5xl">{k.value}</span><span className="text-sm text-muted-foreground">{k.unit}</span></div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="sr-card min-w-0 p-4" aria-label="通量趋势">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 className="flex items-center gap-1.5 text-sm font-strong"><Activity className="size-4 text-primary" aria-hidden />24 小时数据通量 · {region}</h2>
            <div className="ml-auto flex gap-3 text-xs text-muted-foreground">
              {['卫星链路', '岸基雷达', '浮标回传'].map((l, k) => <span key={l} className="flex items-center gap-1"><span className={cn('h-0.5 w-3', BG[k])} />{l}</span>)}
            </div>
          </div>
          <svg viewBox={`0 0 ${W} ${Hh + 20}`} className="w-full" role="img" aria-label="数据通量折线图" onMouseLeave={() => setHover(null)}>
            {[0, 0.25, 0.5, 0.75, 1].map(g => <line key={g} x1="0" x2={W} y1={Hh * g} y2={Hh * g} className="stroke-border" strokeDasharray="2 4" />)}
            {lines.map((vs, k) => <path key={k} d={path(vs)} fill="none" className={STROKE[k]} strokeWidth="2" />)}
            {Array.from({ length: 24 }, (_, i) => (
              <rect key={i} x={(i / 23) * W - W / 46} y="0" width={W / 23} height={Hh} fill="transparent" onMouseEnter={() => setHover(i)} />
            ))}
            {hover !== null && (
              <g>
                <line x1={(hover / 23) * W} x2={(hover / 23) * W} y1="0" y2={Hh} className="stroke-foreground" strokeOpacity="0.4" />
                {lines.map((vs, k) => <circle key={k} cx={(hover / 23) * W} cy={Hh - (vs[hover] / 80) * Hh} r="3.5" className={FILL[k]} />)}
              </g>
            )}
            {[0, 6, 12, 18, 23].map(i => <text key={i} x={(i / 23) * W} y={Hh + 16} textAnchor="middle" className="fill-muted-foreground text-xs">{String(i).padStart(2, '0')}:00</text>)}
          </svg>
          {hover !== null && (
            <div className="mt-2 flex gap-4 text-xs sr-num">
              <span className="text-muted-foreground">{String(hover).padStart(2, '0')}:00</span>
              {lines.map((vs, k) => <span key={k}>{['卫星', '雷达', '浮标'][k]} {vs[hover].toFixed(1)} Gb</span>)}
            </div>
          )}
        </section>

        <section className="sr-card p-4" aria-label="传感器构成">
          <h2 className="mb-3 text-sm font-strong">传感器读数占比</h2>
          <div className="flex items-center gap-4">
            <svg viewBox="0 0 180 180" className="size-40 shrink-0" role="img" aria-label="8 类传感器占比环形图">
              {arcs.map(a => <path key={a.k} d={a.d} fill="none" className={STROKE[a.k]} strokeWidth="22" />)}
              <text x="90" y="86" textAnchor="middle" className="fill-foreground text-xl sr-num">{b.buoys * 8}</text>
              <text x="90" y="104" textAnchor="middle" className="fill-muted-foreground text-xs">路传感器</text>
            </svg>
            <ul className="grid flex-1 grid-cols-1 gap-1 text-xs sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {SENSORS.map((s, k) => (
                <li key={s} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-sm', BG[k])} />{s}<span className="sr-num ml-auto text-muted-foreground">{(share[k] * 100).toFixed(1)}%</span></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="sr-card p-4 xl:col-span-2" aria-label="遥测面板">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-sm font-strong">分项遥测负载</h2>
            <Badge tone="info" subtle>每 2 秒刷新</Badge>
          </div>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
            {SENSORS.map((s, k) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <div className="sr-well flex h-32 w-full items-end overflow-hidden p-1">
                  <div className={cn('w-full rounded-sm transition-all duration-700', BG[k])} style={{ height: `${bars[k]}%` }} />
                </div>
                <span className="sr-num text-sm font-strong">{bars[k]}%</span>
                <span className="text-xs text-muted-foreground">{s}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
