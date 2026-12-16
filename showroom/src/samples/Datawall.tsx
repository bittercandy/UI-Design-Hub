import { useMemo, useState } from 'react'
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2,
  Cpu, Database, Globe, Radio, Server, ShieldCheck
} from 'lucide-react'
import { Badge, Dot, type Tone } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { cn } from '../lib/cn'

type TimeRange = '1h' | '6h' | '24h' | '7d'
type AlertLevel = '全部' | '严重' | '警告' | '信息'

interface MetricCard {
  label: string
  value: Record<TimeRange, string>
  delta: Record<TimeRange, string>
  trend: 'up' | 'down'
  goodWhenDown?: boolean
  stroke: string
  spark: Record<TimeRange, number[]>
}

const METRICS: MetricCard[] = [
  {
    label: '实时吞吐 (QPS)',
    value: { '1h': '48,920', '6h': '44,180', '24h': '39,640', '7d': '41,210' },
    delta: { '1h': '+8.4%', '6h': '+5.1%', '24h': '+12.2%', '7d': '+9.6%' },
    trend: 'up', stroke: 'stroke-chart-1',
    spark: {
      '1h': [36, 40, 38, 44, 46, 45, 49],
      '6h': [30, 34, 39, 41, 42, 43, 44],
      '24h': [22, 28, 35, 42, 38, 40, 39],
      '7d': [32, 35, 37, 36, 39, 41, 41]
    }
  },
  {
    label: 'P99 响应延迟',
    value: { '1h': '38.4 ms', '6h': '41.2 ms', '24h': '44.8 ms', '7d': '42.0 ms' },
    delta: { '1h': '-6.2%', '6h': '-3.4%', '24h': '+2.1%', '7d': '-4.8%' },
    trend: 'down', goodWhenDown: true, stroke: 'stroke-chart-2',
    spark: {
      '1h': [46, 44, 43, 41, 40, 39, 38],
      '6h': [48, 45, 44, 43, 42, 42, 41],
      '24h': [40, 42, 47, 49, 46, 45, 45],
      '7d': [47, 46, 44, 45, 43, 42, 42]
    }
  },
  {
    label: '核心集群可用率',
    value: { '1h': '99.992%', '6h': '99.988%', '24h': '99.981%', '7d': '99.985%' },
    delta: { '1h': '+0.01%', '6h': '+0.02%', '24h': '+0.01%', '7d': '+0.03%' },
    trend: 'up', stroke: 'stroke-chart-3',
    spark: {
      '1h': [98, 99, 99, 100, 100, 100, 100],
      '6h': [97, 98, 99, 99, 99, 100, 100],
      '24h': [96, 98, 99, 98, 99, 99, 99],
      '7d': [98, 98, 99, 99, 99, 100, 100]
    }
  },
  {
    label: '活跃告警数',
    value: { '1h': '3', '6h': '5', '24h': '9', '7d': '14' },
    delta: { '1h': '-2 条', '6h': '-1 条', '24h': '+2 条', '7d': '-5 条' },
    trend: 'down', goodWhenDown: true, stroke: 'stroke-chart-4',
    spark: {
      '1h': [6, 5, 5, 4, 4, 3, 3],
      '6h': [8, 7, 7, 6, 6, 5, 5],
      '24h': [5, 6, 8, 11, 10, 9, 9],
      '7d': [21, 19, 18, 17, 16, 15, 14]
    }
  }
]

interface AlertItem {
  id: string
  level: Exclude<AlertLevel, '全部'>
  tone: Tone
  node: string
  message: string
  time: string
  acked: boolean
}

const INITIAL_ALERTS: AlertItem[] = [
  { id: 'AL-901', level: '严重', tone: 'destructive', node: 'cn-east-gpu-04', message: '显存水位连续 5 分钟超过 92%', time: '22:08:14', acked: false },
  { id: 'AL-902', level: '警告', tone: 'warning', node: 'sg-edge-gw-02', message: '跨境出口抖动 P95 上升至 118ms', time: '22:04:51', acked: false },
  { id: 'AL-903', level: '警告', tone: 'warning', node: 'cn-south-db-01', message: '只读副本复制延迟 1.8s', time: '21:57:09', acked: false },
  { id: 'AL-904', level: '信息', tone: 'info', node: 'us-west-edge-09', message: '自动弹性扩容 +2 实例已就绪', time: '21:42:30', acked: true }
]

const CLUSTERS = [
  { name: '华东核心仓 · cn-east-1', region: '上海', cpu: 68, mem: 74, qps: '18,420', status: '健康' as const, tone: 'success' as Tone },
  { name: '华南调度仓 · cn-south-1', region: '深圳', cpu: 54, mem: 62, qps: '12,180', status: '健康' as const, tone: 'success' as Tone },
  { name: '亚太边缘池 · ap-sg-1', region: '新加坡', cpu: 81, mem: 79, qps: '10,640', status: '预警' as const, tone: 'warning' as Tone },
  { name: '北美灾备池 · us-west-2', region: '洛杉矶', cpu: 39, mem: 48, qps: '7,680', status: '健康' as const, tone: 'success' as Tone }
]

const SERIES_BY_RANGE: Record<TimeRange, { labels: string[]; lines: { name: string; stroke: string; values: number[] }[] }> = {
  '1h': {
    labels: ['21:15', '21:25', '21:35', '21:45', '21:55', '22:05', '22:15'],
    lines: [
      { name: '华东核心', stroke: 'stroke-chart-1', values: [152, 164, 158, 172, 179, 181, 184] },
      { name: '华南调度', stroke: 'stroke-chart-2', values: [102, 108, 114, 118, 116, 120, 122] },
      { name: '亚太边缘', stroke: 'stroke-chart-3', values: [78, 84, 92, 96, 104, 108, 106] }
    ]
  },
  '6h': {
    labels: ['16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'],
    lines: [
      { name: '华东核心', stroke: 'stroke-chart-1', values: [120, 136, 150, 168, 174, 178, 184] },
      { name: '华南调度', stroke: 'stroke-chart-2', values: [88, 94, 102, 112, 115, 119, 122] },
      { name: '亚太边缘', stroke: 'stroke-chart-3', values: [64, 70, 79, 88, 95, 102, 106] }
    ]
  },
  '24h': {
    labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '22:00'],
    lines: [
      { name: '华东核心', stroke: 'stroke-chart-1', values: [72, 58, 112, 165, 148, 176, 184] },
      { name: '华南调度', stroke: 'stroke-chart-2', values: [48, 42, 84, 118, 106, 116, 122] },
      { name: '亚太边缘', stroke: 'stroke-chart-3', values: [54, 49, 76, 98, 86, 101, 106] }
    ]
  },
  '7d': {
    labels: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
    lines: [
      { name: '华东核心', stroke: 'stroke-chart-1', values: [148, 156, 162, 170, 178, 166, 184] },
      { name: '华南调度', stroke: 'stroke-chart-2', values: [98, 104, 110, 114, 120, 112, 122] },
      { name: '亚太边缘', stroke: 'stroke-chart-3', values: [82, 86, 90, 94, 102, 96, 106] }
    ]
  }
}

const HEAT_CELLS = [
  'ok', 'ok', 'ok', 'ok', 'warn', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok',
  'ok', 'ok', 'err', 'ok', 'ok', 'ok', 'ok', 'warn', 'ok', 'ok', 'ok', 'ok'
] as const

function Sparkline({ values, stroke }: { values: number[]; stroke: string }) {
  const min = Math.min(...values), max = Math.max(...values)
  const span = Math.max(1, max - min)
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 96 + 2},${26 - ((v - min) / span) * 20}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" className="h-7 w-24 shrink-0" aria-hidden="true">
      <polyline fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={stroke} points={pts} />
    </svg>
  )
}

function TelemetryChart({ range }: { range: TimeRange }) {
  const data = SERIES_BY_RANGE[range]
  const W = 640, H = 220, P = { l: 42, r: 16, t: 14, b: 28 }
  const max = 200
  const x = (i: number) => P.l + (i * (W - P.l - P.r)) / (data.labels.length - 1)
  const y = (v: number) => P.t + (1 - v / max) * (H - P.t - P.b)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`近 ${range} 多区域吞吐态势曲线`}>
      {[0, 50, 100, 150, 200].map(v => (
        <g key={v}>
          <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="stroke-border" strokeDasharray={v ? '3 4' : undefined} />
          <text x={P.l - 8} y={y(v) + 4} textAnchor="end" className="sr-num fill-muted-foreground text-xs">{v}k</text>
        </g>
      ))}
      {data.labels.map((lbl, i) => (
        <text key={lbl} x={x(i)} y={H - 8} textAnchor="middle" className="sr-num fill-muted-foreground text-xs">{lbl}</text>
      ))}
      {data.lines.map(line => (
        <g key={line.name}>
          <polyline
            fill="none"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={line.stroke}
            points={line.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
          />
          <circle
            cx={x(line.values.length - 1)}
            cy={y(line.values[line.values.length - 1])}
            r={3.5}
            strokeWidth={2}
            className={cn(line.stroke, 'fill-card')}
          />
        </g>
      ))}
    </svg>
  )
}

export default function Datawall() {
  const [range, setRange] = useState<TimeRange>('1h')
  const [level, setLevel] = useState<AlertLevel>('全部')
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS)

  const filteredAlerts = useMemo(
    () => alerts.filter(a => level === '全部' || a.level === level),
    [alerts, level]
  )

  const ackAlert = (id: string) =>
    setAlerts(list => list.map(a => (a.id === id ? { ...a, acked: true } : a)))

  return (
    <div className="sr-page min-h-screen">
      <header className="sr-topbar sticky top-0 z-20 flex flex-wrap items-center gap-3 px-6 py-3 max-md:px-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Radio className="size-4" />
          </span>
          <div className="leading-tight">
            <h1 className="sr-h text-base">全局算力与仓网态势监控大屏</h1>
            <p className="text-xs text-muted-foreground">Telemetry Wall · 4 区域 · 24 核心节点实时遥测</p>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Badge tone="success" subtle>
            <Dot tone="success" />
            链路正常
          </Badge>
          <div className="inline-flex rounded-md border border-border bg-card p-0.5" role="group" aria-label="时间窗口">
            {(['1h', '6h', '24h', '7d'] as TimeRange[]).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                aria-pressed={range === r}
                className={cn(
                  'sr-num rounded-sm px-2.5 py-1 text-xs transition-colors',
                  range === r ? 'bg-primary text-primary-foreground font-strong' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex flex-col gap-5 p-6 max-md:gap-3.5 max-md:p-3">
        <section aria-label="关键遥测指标" className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1 max-md:gap-3">
          {METRICS.map(m => {
            const positive = m.goodWhenDown ? m.trend === 'down' : m.trend === 'up'
            return (
              <Card key={m.label} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">{m.label}</p>
                    <p className="sr-num sr-h mt-1.5 text-2xl">{m.value[range]}</p>
                  </div>
                  <Sparkline values={m.spark[range]} stroke={m.stroke} />
                </div>
                <p className="mt-2.5 flex items-center gap-1.5 text-xs">
                  <span className={cn('inline-flex items-center gap-0.5 font-strong', positive ? 'text-success' : 'text-destructive')}>
                    {m.trend === 'up' ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                    {m.delta[range]}
                  </span>
                  <span className="text-muted-foreground">对比上一 {range} 周期</span>
                </p>
              </Card>
            )
          })}
        </section>

        <section className="grid grid-cols-12 gap-4 max-lg:grid-cols-1 max-md:gap-3">
          <Card className="col-span-8 max-lg:col-span-1">
            <CardHeader className="flex-wrap">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="size-4 text-primary" />
                  多区域实时吞吐态势
                </CardTitle>
                <CardDescription>时间窗口：{range} · 单位：k req/min</CardDescription>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                {SERIES_BY_RANGE[range].lines.map((l, idx) => (
                  <span key={l.name} className="inline-flex items-center gap-1.5">
                    <span className={cn('inline-block h-0.5 w-3 rounded-full', ['bg-chart-1', 'bg-chart-2', 'bg-chart-3'][idx])} />
                    {l.name}
                  </span>
                ))}
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <TelemetryChart range={range} />
              <div className="sr-rule pt-4">
                <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-strong text-foreground">
                    <ShieldCheck className="size-3.5 text-success" />
                    24 核心节点健康矩阵
                  </span>
                  <span className="sr-num">21 健康 · 2 预警 · 1 严重</span>
                </div>
                <div className="grid grid-cols-12 gap-1.5 max-sm:grid-cols-6" role="img" aria-label="24 个集群节点健康热力格">
                  {HEAT_CELLS.map((state, i) => (
                    <span
                      key={i}
                      title={`node-${String(i + 1).padStart(2, '0')} (${state})`}
                      className={cn(
                        'h-5 rounded-sm transition-opacity hover:opacity-80',
                        state === 'ok' && 'bg-success/80',
                        state === 'warn' && 'bg-warning',
                        state === 'err' && 'bg-destructive'
                      )}
                    />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="col-span-4 flex flex-col max-lg:col-span-1">
            <CardHeader className="flex-wrap gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="size-4 text-warning" />
                  实时告警流
                </CardTitle>
                <CardDescription>未确认 {alerts.filter(a => !a.acked).length} 条</CardDescription>
              </div>
              <div className="flex gap-1">
                {(['全部', '严重', '警告', '信息'] as AlertLevel[]).map(lv => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setLevel(lv)}
                    aria-pressed={level === lv}
                    className={cn(
                      'rounded-sm px-2 py-1 text-xs transition-colors',
                      level === lv ? 'bg-primary text-primary-foreground font-strong' : 'text-muted-foreground hover:bg-accent'
                    )}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-2.5">
              {filteredAlerts.map(a => (
                <div key={a.id} className={cn('rounded-md border border-border bg-surface-sunken/40 p-3', a.acked && 'opacity-60')}>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={a.tone} subtle>
                      <Dot tone={a.tone} />
                      {a.level}
                    </Badge>
                    <span className="sr-num text-xs text-muted-foreground">{a.time}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-strong">{a.message}</p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="sr-num">{a.node}</span>
                    {a.acked ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircle2 className="size-3.5" />
                        已确认
                      </span>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => ackAlert(a.id)}>确认告警</Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Server className="size-4 text-primary" />
                区域集群资源水位
              </CardTitle>
              <CardDescription>CPU / 内存占用与实时吞吐明细</CardDescription>
            </div>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full min-w-2xl border-collapse">
              <thead className="bg-muted/60">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-strong text-muted-foreground">集群</th>
                  <th className="px-4 py-2 text-left text-xs font-strong text-muted-foreground">区域</th>
                  <th className="px-4 py-2 text-left text-xs font-strong text-muted-foreground">CPU 水位</th>
                  <th className="px-4 py-2 text-left text-xs font-strong text-muted-foreground">内存水位</th>
                  <th className="px-4 py-2 text-right text-xs font-strong text-muted-foreground">QPS</th>
                  <th className="px-4 py-2 text-left text-xs font-strong text-muted-foreground">状态</th>
                </tr>
              </thead>
              <tbody>
                {CLUSTERS.map(c => (
                  <tr key={c.name} className="h-row border-t border-border hover:bg-accent/50">
                    <td className="px-4 text-sm font-strong">{c.name}</td>
                    <td className="px-4 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="size-3.5" />
                        {c.region}
                      </span>
                    </td>
                    <td className="px-4">
                      <div className="flex items-center gap-2">
                        <Cpu className="size-3.5 text-muted-foreground" />
                        <span className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                          <span className={cn('block h-full rounded-full', c.cpu > 75 ? 'bg-warning' : 'bg-chart-1')} style={{ width: `${c.cpu}%` }} />
                        </span>
                        <span className="sr-num text-xs">{c.cpu}%</span>
                      </div>
                    </td>
                    <td className="px-4">
                      <div className="flex items-center gap-2">
                        <Database className="size-3.5 text-muted-foreground" />
                        <span className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                          <span className={cn('block h-full rounded-full', c.mem > 75 ? 'bg-warning' : 'bg-chart-2')} style={{ width: `${c.mem}%` }} />
                        </span>
                        <span className="sr-num text-xs">{c.mem}%</span>
                      </div>
                    </td>
                    <td className="sr-num px-4 text-right text-sm">{c.qps}</td>
                    <td className="px-4">
                      <Badge tone={c.tone} subtle>
                        <Dot tone={c.tone} />
                        {c.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </div>
  )
}
