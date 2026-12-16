import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { BellRing, CheckCheck, Pause, Play, Regex, ShieldAlert, TerminalSquare, UserRound } from 'lucide-react'
import { Button } from '../components/ui/button'
import { cn } from '../lib/cn'

type Level = 'INFO' | 'WARN' | 'ERR'
interface Line { id: number; ts: string; level: Level; svc: string; msg: string }

const SVCS = ['gateway', 'auth', 'billing', 'search', 'queue']
const MSGS: Record<Level, string[]> = {
  INFO: ['GET /api/v2/orders 200 18ms', 'cache warmup done keys=48210', 'worker heartbeat ok pid=3341', 'session refreshed uid=88412', 'POST /api/v2/pay 201 64ms'],
  WARN: ['slow query 1240ms table=orders', 'retry 2/3 upstream=payment-gw', 'pool usage 82% conns=164/200', 'rate limit near threshold ip=10.4.8.21'],
  ERR: ['upstream timeout after 5000ms host=payment-gw', 'NullPointerException at InvoiceService.render', 'disk usage 94% mount=/var/lib/kafka']
}

let seq = 0
const pad = (n: number) => String(n).padStart(2, '0')
function makeLine(i: number): Line {
  const r = (i * 7919) % 100
  const level: Level = r < 70 ? 'INFO' : r < 90 ? 'WARN' : 'ERR'
  const pool = MSGS[level]
  const t = 22 * 3600 + 40 * 60 + i * 3
  return { id: seq++, ts: `${pad(Math.floor(t / 3600) % 24)}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}.${String((i * 137) % 1000).padStart(3, '0')}`, level, svc: SVCS[(i * 31) % SVCS.length], msg: pool[(i * 13) % pool.length] }
}
const SEED = Array.from({ length: 40 }, (_, i) => makeLine(i))

const levelCls: Record<Level, string> = { INFO: 'text-muted-foreground', WARN: 'text-warning', ERR: 'text-destructive' }

interface Incident { id: string; title: string; sev: 'P1' | 'P2'; since: string; acked: boolean }

export default function InkTerminalWatch() {
  const [lines, setLines] = useState<Line[]>(SEED)
  const [levels, setLevels] = useState<Level[]>(['INFO', 'WARN', 'ERR'])
  const [pattern, setPattern] = useState('timeout|slow')
  const [follow, setFollow] = useState(true)
  const [sel, setSel] = useState<number | null>(null)
  const [incidents, setIncidents] = useState<Incident[]>([
    { id: 'INC-2207', title: 'payment-gw 上游超时率 > 3%', sev: 'P1', since: '22:41', acked: false },
    { id: 'INC-2206', title: 'kafka 磁盘水位 94%', sev: 'P2', since: '22:18', acked: false },
    { id: 'INC-2203', title: 'orders 慢查询堆积', sev: 'P2', since: '21:55', acked: true }
  ])
  const boxRef = useRef<HTMLDivElement>(null)
  const counter = useRef(SEED.length)

  useEffect(() => {
    if (!follow) return
    const id = setInterval(() => {
      setLines(ls => [...ls.slice(-199), makeLine(counter.current++)])
    }, 1200)
    return () => clearInterval(id)
  }, [follow])

  useEffect(() => {
    if (follow && boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight
  }, [lines, follow])

  const { re, reErr } = useMemo(() => {
    if (!pattern) return { re: null, reErr: '' }
    try { return { re: new RegExp(`(${pattern})`, 'gi'), reErr: '' } } catch (e) { return { re: null, reErr: (e as Error).message } }
  }, [pattern])

  const shown = lines.filter(l => levels.includes(l.level))
  const counts = useMemo(() => {
    const c: Record<Level, number> = { INFO: 0, WARN: 0, ERR: 0 }
    for (const l of lines) c[l.level]++
    return c
  }, [lines])
  const matched = re ? shown.filter(l => l.msg.search(new RegExp(pattern, 'i')) >= 0).length : 0

  const highlight = (msg: string) => {
    if (!re) return msg
    return msg.split(re).map((seg, i) => (i % 2 === 1 ? <mark key={i} className="rounded-sm bg-primary/25 text-primary">{seg}</mark> : <Fragment key={i}>{seg}</Fragment>))
  }

  return (
    <div className="mx-auto grid w-full max-w-[1680px] gap-3 bg-background p-3 font-mono text-foreground lg:grid-cols-[minmax(0,1fr)_340px] lg:p-5">
      <section className="sr-card flex min-w-0 flex-col" aria-label="日志检索">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <TerminalSquare className="size-4 text-primary" aria-hidden />
          <span className="text-sm font-strong">prod-cn-east / *.log</span>
          <div className="ml-auto flex gap-1">
            {(['INFO', 'WARN', 'ERR'] as Level[]).map(l => (
              <button key={l} type="button" aria-pressed={levels.includes(l)} onClick={() => setLevels(ls => (ls.includes(l) ? ls.filter(x => x !== l) : [...ls, l]))}
                className={cn('sr-btn sr-btn-outline px-2 py-0.5 text-xs', levels.includes(l) ? levelCls[l] : 'text-muted-foreground line-through opacity-60')}>
                {l} <span className="sr-num">{counts[l]}</span>
              </button>
            ))}
          </div>
          <Button size="sm" variant={follow ? 'secondary' : 'outline'} onClick={() => setFollow(f => !f)}>
            {follow ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}{follow ? '暂停跟随' : '继续跟随'}
          </Button>
        </div>
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <Regex className="size-4 text-muted-foreground" aria-hidden />
          <span className="text-primary">/</span>
          <input value={pattern} onChange={e => setPattern(e.target.value)} spellCheck={false} aria-label="正则表达式过滤"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" placeholder="输入正则，例如 timeout|5\d\d" />
          <span className="text-primary">/gi</span>
          <span className={cn('text-xs', reErr ? 'text-destructive' : 'text-muted-foreground')}>{reErr ? '正则无效' : `${matched} 命中`}</span>
        </div>
        <div ref={boxRef} className="sr-well m-3 h-96 overflow-auto p-2 text-xs leading-relaxed lg:h-128" onWheel={() => setFollow(false)}>
          {shown.map(l => {
            const hit = re ? l.msg.search(new RegExp(pattern, 'i')) >= 0 : false
            return (
              <button key={l.id} type="button" onClick={() => setSel(l.id)}
                className={cn('flex w-full gap-3 whitespace-nowrap rounded-sm px-2 text-left',
                  sel === l.id ? 'bg-primary/20' : hit ? 'bg-primary/8' : 'hover:bg-muted')}>
                <span className="sr-num text-muted-foreground">{l.ts}</span>
                <span className={cn('w-10 shrink-0 font-strong', levelCls[l.level])}>{l.level}</span>
                <span className="w-16 shrink-0 text-info">{l.svc}</span>
                <span className={cn(l.level === 'ERR' && 'text-destructive')}>{highlight(l.msg)}</span>
              </button>
            )
          })}
        </div>
        <div className="flex justify-between border-t border-border px-3 py-1.5 text-xs text-muted-foreground">
          <span>{shown.length} / {lines.length} 行</span>
          <span>{follow ? '● tail -f' : '○ 已暂停 · 滚动查看历史'}</span>
        </div>
      </section>

      <aside className="flex flex-col gap-3">
        <section className="sr-card p-3" aria-label="值班信息">
          <div className="mb-2 flex items-center gap-2 text-sm font-strong"><UserRound className="size-4 text-primary" aria-hidden />本周值班</div>
          <div className="sr-well p-3 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">主值</span><span>chen.yu</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">副值</span><span>li.wan</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">升级</span><span>sre-lead</span></div>
          </div>
        </section>
        <section className="sr-card flex-1 p-3" aria-label="活动告警">
          <div className="mb-2 flex items-center gap-2 text-sm font-strong">
            <BellRing className="size-4 text-warning" aria-hidden />活动告警
            <span className="ml-auto text-xs text-muted-foreground">{incidents.filter(i => !i.acked).length} 待确认</span>
          </div>
          <ul className="space-y-2">
            {incidents.map(i => (
              <li key={i.id} className={cn('sr-well p-3', !i.acked && i.sev === 'P1' && 'border-destructive')}>
                <div className="flex items-center gap-2 text-xs">
                  <span className={cn('font-strong', i.sev === 'P1' ? 'text-destructive' : 'text-warning')}>{i.sev}</span>
                  <span className="text-muted-foreground">{i.id}</span>
                  <span className="ml-auto text-muted-foreground">since {i.since}</span>
                </div>
                <div className="my-1.5 text-sm">{i.title}</div>
                {i.acked ? (
                  <span className="flex items-center gap-1 text-xs text-success"><CheckCheck className="size-3.5" aria-hidden />已确认 · chen.yu</span>
                ) : (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setIncidents(is => is.map(x => (x.id === i.id ? { ...x, acked: true } : x)))}><ShieldAlert className="size-3.5" aria-hidden />值班确认</Button>
                    <Button size="sm" variant="ghost" onClick={() => setPattern(i.title.split(' ')[0])}>查日志</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}
