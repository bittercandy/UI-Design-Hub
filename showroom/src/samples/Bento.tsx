import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  Activity, ArrowRight, ArrowUpRight, Boxes, Command, CornerDownLeft, FileDown, GitBranch, Layers, Moon, Palette,
  Search, ShieldCheck, Sparkles, Users, Zap
} from 'lucide-react'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { catalog } from '../lib/catalog'
import { cn } from '../lib/cn'

// 固定种子数据：虚构产品“栖云 Studio”的发布展示台。数据为合成，非真实业务。
const KPIS = [
  { label: '月活设计团队', value: 12840, suffix: '', delta: '+18.2%', icon: Users },
  { label: 'Token 同步成功率', value: 99.97, suffix: '%', delta: '+0.04pt', icon: ShieldCheck, digits: 2 },
  { label: '平均换肤耗时', value: 6.5, suffix: ' ms', delta: '-41%', icon: Zap, digits: 1 }
]
const SPARK = [18, 22, 21, 27, 31, 29, 36, 41, 39, 47, 52, 58]
const CHART_COLORS = [
  'bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4',
  'bg-chart-5', 'bg-chart-6', 'bg-chart-7', 'bg-chart-8'
] as const
const COMMANDS = [
  { id: 'new', label: '新建设计系统', hint: 'N', icon: Sparkles, group: '创建' },
  { id: 'theme', label: '切换主题预设…', hint: 'T', icon: Palette, group: '创建' },
  { id: 'export', label: '导出 DESIGN.md 与 tokens', hint: 'E', icon: FileDown, group: '操作' },
  { id: 'branch', label: '从 main 创建主题分支', hint: 'B', icon: GitBranch, group: '操作' },
  { id: 'dark', label: '预览深色模式', hint: 'D', icon: Moon, group: '视图' },
  { id: 'layers', label: '查看组件层级', hint: 'L', icon: Layers, group: '视图' },
  { id: 'audit', label: '运行视觉不变量校验', hint: 'V', icon: ShieldCheck, group: '操作' }
]

const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** 数字递增：进入视口后从 0 缓动到目标值（easeOutExpo）；减少动效时直接显示终值 */
function CountUp({ value, digits = 0, suffix = '' }: { value: number; digits?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(() => (reducedMotion() ? value : 0))
  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion()) { setShown(value); return }
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now(), dur = 1400
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / dur)
        setShown(value * (p === 1 ? 1 : 1 - Math.pow(2, -10 * p)))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [value])
  return <span ref={ref} className="sr-num">{shown.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}{suffix}</span>
}

/** 便当格子：主题材质卡 + 镜面顶边高光 */
function Tile({ className, children, beam, spot }: { className?: string; children: ReactNode; beam?: boolean; spot?: boolean }) {
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!spot) return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--bn-mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--bn-my', `${e.clientY - r.top}px`)
  }
  return (
    <div onPointerMove={onMove} className={cn('sr-card bn-tile relative flex min-h-38 flex-col overflow-hidden', beam && 'bn-beam', spot && 'bn-spot', className)}>
      {children}
    </div>
  )
}

function Sparkline() {
  const W = 280, H = 84, max = 64
  const pts = SPARK.map((v, i) => [(i / (SPARK.length - 1)) * W, H - (v / max) * H] as const)
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full" role="img" aria-label="近 12 周导出次数趋势">
      <polygon points={`0,${H} ${line} ${W},${H}`} className="fill-chart-1/15" />
      <polyline points={line} fill="none" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" className="stroke-chart-1" />
      <circle cx={pts[pts.length - 1][0] - 3} cy={pts[pts.length - 1][1] + 3} r={4} className="fill-card stroke-chart-1" strokeWidth={2} />
    </svg>
  )
}

function CommandPalette({ open, onClose, onRun }: { open: boolean; onClose: () => void; onRun: (label: string) => void }) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useMemo(() => COMMANDS.filter(c => !q.trim() || c.label.toLowerCase().includes(q.trim().toLowerCase())), [q])
  useEffect(() => { if (open) { setQ(''); setActive(0); requestAnimationFrame(() => input.current?.focus()) } }, [open])
  if (!open) return null
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => (i + 1) % Math.max(1, list.length)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => (i - 1 + list.length) % Math.max(1, list.length)) }
    else if (e.key === 'Enter' && list[active]) { e.preventDefault(); onRun(list[active].label); onClose() }
    else if (e.key === 'Escape') { e.preventDefault(); onClose() }
  }
  let lastGroup = ''
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center bg-overlay/60 px-4 pt-12 sm:pt-24 lg:pt-32" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="命令面板" onClick={e => e.stopPropagation()} onKeyDown={onKey}
        className="sr-pop bn-palette w-full max-w-lg overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="size-4 text-muted-foreground" />
          <input ref={input} value={q} onChange={e => { setQ(e.target.value); setActive(0) }} placeholder="输入命令或搜索…"
            role="combobox" aria-expanded="true" aria-controls="bn-cmd-list" aria-activedescendant={list[active] ? `bn-cmd-${list[active].id}` : undefined}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          <kbd className="rounded-sm border border-border px-1.5 font-mono text-xs text-muted-foreground">Esc</kbd>
        </div>
        <ul id="bn-cmd-list" role="listbox" className="max-h-80 overflow-y-auto p-1.5">
          {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">没有匹配的命令</li>}
          {list.map((c, i) => {
            const head = c.group !== lastGroup ? (lastGroup = c.group) : null
            return (
              <li key={c.id}>
                {head && <p className="px-2.5 pt-2 pb-1 text-xs text-muted-foreground">{head}</p>}
                <button type="button" id={`bn-cmd-${c.id}`} role="option" aria-selected={i === active}
                  onPointerMove={() => setActive(i)} onClick={() => { onRun(c.label); onClose() }}
                  className={cn('flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm max-md:min-h-touch',
                    i === active ? 'bg-brand text-brand-foreground' : 'text-foreground')}>
                  <c.icon className={cn('size-4', i !== active && 'text-muted-foreground')} />
                  <span className="flex-1">{c.label}</span>
                  {i === active ? <CornerDownLeft className="size-3.5" /> : <kbd className="font-mono text-xs text-muted-foreground">{c.hint}</kbd>}
                </button>
              </li>
            )
          })}
        </ul>
        <div className="flex items-center gap-3 border-t border-border px-4 py-2 text-xs text-muted-foreground">
          <span>↑↓ 选择</span><span>↵ 执行</span><span className="ml-auto">{list.length} 条命令</span>
        </div>
      </div>
    </div>
  )
}

export default function Bento() {
  const [palette, setPalette] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(id)
  }, [toast])

  return (
    <div className="sr-page bn-dots min-h-screen">
      <header className="sr-topbar sticky top-0 z-20 flex h-14 items-center gap-3 px-6 max-sm:px-4">
        <span className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground"><Boxes className="size-4" /></span>
        <p className="sr-h text-base">栖云 Studio</p>
        <nav className="ml-6 flex items-center gap-5 text-sm text-muted-foreground max-md:hidden">
          <a href="#" onClick={e => e.preventDefault()} className="text-foreground">展示台</a>
          <a href="#" onClick={e => e.preventDefault()} className="hover:text-foreground">组件</a>
          <a href="#" onClick={e => e.preventDefault()} className="hover:text-foreground">变更日志</a>
        </nav>
        <button type="button" onClick={() => setPalette(true)}
          className="sr-field ml-auto flex h-9 w-64 items-center gap-2 px-3 text-sm text-muted-foreground max-md:w-auto max-md:min-h-touch">
          <Search className="size-4" /><span className="flex-1 text-left max-md:sr-only">搜索或执行命令…</span>
          <kbd className="inline-flex items-center gap-0.5 rounded-sm border border-border px-1.5 font-mono text-xs">{isMac ? <Command className="size-3" /> : 'Ctrl'}K</kbd>
        </button>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10 max-sm:px-4 max-sm:py-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="info" subtle className="mb-3"><Sparkles className="size-3.5" />v4.0 发布</Badge>
            <h1 className="sr-h text-3xl max-sm:text-2xl">一套 Token，四维换肤，全端一致</h1>
            <p className="mt-2 max-w-xl text-muted-foreground">高级 Bento 展示台：便当网格 · 点阵底纹 · 镜面顶边高光 · 边框流光 · 聚光灯 KPI · 数字递增 · ⌘K 命令面板。</p>
          </div>
          <Button onClick={() => setPalette(true)}><Command className="size-4" />打开命令面板</Button>
        </div>

        <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
          <Tile beam className="col-span-2 row-span-2 justify-between p-7 max-sm:col-span-1">
            <div>
              <p className="text-sm text-muted-foreground">主卡 · 边框流光</p>
              <h2 className="sr-h mt-3 text-2xl">把设计决策变成可执行的代码契约</h2>
              <p className="mt-3 max-w-md text-muted-foreground">从 {catalog.presets.length} 套基准预设出发，旋转 Palette / Surface / Density / Typography 四个旋钮，导出 DESIGN.md、tokens 与校验器，交给任意 Coding Agent 也不会跑偏。</p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button onClick={() => setToast('已创建设计系统草稿')}>开始搭建<ArrowRight className="size-4" /></Button>
              <Button variant="outline" onClick={() => setToast('已复制分享链接')}>查看示例</Button>
              <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground"><Activity className="size-3.5" />840 项对比度校验全部通过</span>
            </div>
          </Tile>

          {KPIS.map(k => (
            <Tile key={k.label} spot className="justify-between p-5">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{k.label}</span><k.icon className="size-4" />
              </div>
              <p className="sr-h mt-4 text-3xl"><CountUp value={k.value} digits={k.digits} suffix={k.suffix} /></p>
              <p className="mt-1 flex items-center gap-1 text-xs text-success"><ArrowUpRight className="size-3.5" />{k.delta}<span className="text-muted-foreground">较上季度</span></p>
            </Tile>
          ))}

          <Tile spot className="p-5">
            <div className="flex items-center justify-between text-sm text-muted-foreground"><span>近 12 周导出次数</span><span className="sr-num text-foreground">+<CountUp value={222} suffix="%" /></span></div>
            <div className="mt-auto pt-3"><Sparkline /></div>
          </Tile>

          <Tile className="col-span-2 p-5 max-sm:col-span-1">
            <p className="text-sm text-muted-foreground">四维旋钮</p>
            <div className="mt-3 grid grid-cols-4 gap-2 max-sm:grid-cols-2">
              {[['Palette', '10 套色板'], ['Surface', '6 种材质'], ['Density', '3 档密度'], ['Typography', '6 种字体性格']].map(([k, v]) => (
                <div key={k} className="sr-well px-3 py-2.5">
                  <p className="sr-h text-sm">{k}</p>
                  <p className="text-xs text-muted-foreground">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-1.5" aria-label="当前色板图表色">
              {CHART_COLORS.map(bg => <span key={bg} className={cn('h-2 flex-1 rounded-full', bg)} />)}
            </div>
          </Tile>

          <Tile className="col-span-2 flex-row items-center gap-5 p-5 max-sm:col-span-1 max-sm:flex-col max-sm:items-start">
            <div className="flex -space-x-2">
              {['周', '林', 'K', '许'].map((n, i) => (
                <span key={n} className={cn('inline-flex size-9 items-center justify-center rounded-full border-2 border-card text-sm font-strong text-primary-foreground', CHART_COLORS[i])}>{n}</span>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <p className="sr-h text-base">多 Agent 协作不漂移</p>
              <p className="text-sm text-muted-foreground">Claude Code、Codex、Antigravity 共享同一份 hub-lock.json 与不变量校验。</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setPalette(true)}>⌘K 试试</Button>
          </Tile>
        </div>
      </main>

      <CommandPalette open={palette} onClose={() => setPalette(false)} onRun={label => setToast(`已执行：${label}`)} />
      {toast && (
        <div role="status" className="sr-pop fixed bottom-6 left-1/2 z-50 -translate-x-1/2 px-4 py-2.5 text-sm">{toast}</div>
      )}
    </div>
  )
}
