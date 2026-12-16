import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowRight, CornerDownLeft, Package, Search, X } from 'lucide-react'
import { Kbd } from '../components/ui/misc'
import { cn } from '../lib/cn'

// 自动补全 · Autocomplete —— 「Pkgdex 包检索」：前缀优先 + 包含次之，行内幽灵文本预示结果，Tab / → 采纳
const PKGS: { name: string; desc: string; dl: number }[] = [
  { name: 'react', desc: '用于构建用户界面的 JavaScript 库', dl: 2410 },
  { name: 'react-dom', desc: 'React 的 DOM 渲染器', dl: 2280 },
  { name: 'react-router', desc: '声明式路由', dl: 1120 },
  { name: 'react-hook-form', desc: '高性能表单状态管理', dl: 640 },
  { name: 'redux', desc: '可预测的状态容器', dl: 890 },
  { name: 'reselect', desc: '记忆化选择器', dl: 720 },
  { name: 'vite', desc: '下一代前端构建工具', dl: 1540 },
  { name: 'vitest', desc: '由 Vite 驱动的单元测试框架', dl: 980 },
  { name: 'vue', desc: '渐进式 JavaScript 框架', dl: 610 },
  { name: 'valibot', desc: '模块化的模式校验库', dl: 140 },
  { name: 'zod', desc: 'TypeScript 优先的模式校验', dl: 1320 },
  { name: 'zustand', desc: '极简状态管理', dl: 560 },
  { name: 'date-fns', desc: '现代日期工具集', dl: 1730 },
  { name: 'dayjs', desc: '2KB 的日期库', dl: 1490 },
  { name: 'lodash', desc: '实用工具函数库', dl: 3020 },
  { name: 'lucide-react', desc: '一致风格的开源图标', dl: 870 },
  { name: 'tailwindcss', desc: '原子化 CSS 框架', dl: 1860 },
  { name: 'typescript', desc: '带类型的 JavaScript 超集', dl: 3510 },
  { name: 'prettier', desc: '有主见的代码格式化工具', dl: 2140 },
  { name: 'eslint', desc: '可插拔的代码检查工具', dl: 2660 }
]

function suggest(q: string, max: number, contains: boolean) {
  const s = q.trim().toLowerCase()
  if (!s) return []
  const prefix = PKGS.filter(p => p.name.startsWith(s)).sort((a, b) => b.dl - a.dl)
  const inner = contains ? PKGS.filter(p => !p.name.startsWith(s) && p.name.includes(s)).sort((a, b) => b.dl - a.dl) : []
  return [...prefix, ...inner].slice(0, max)
}

export default function AutocompletePage() {
  const [value, setValue] = useState('')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const [delay, setDelay] = useState(120)
  const [max, setMax] = useState(5)
  const [contains, setContains] = useState(true)
  const [picked, setPicked] = useState<string[]>(['typescript'])
  const [stats, setStats] = useState({ keys: 0, computes: 0, accepts: 0, saved: 0 })
  const timer = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => () => window.clearTimeout(timer.current), [])
  const items = useMemo(() => suggest(query, max, contains), [query, max, contains])
  const top = items[Math.min(active, items.length - 1)]
  const ghost = top && value && top.name.startsWith(value.toLowerCase()) && value.length < top.name.length ? top.name.slice(value.length) : ''

  function change(v: string) {
    setValue(v)
    setOpen(true)
    setActive(0)
    setStats(s => ({ ...s, keys: s.keys + 1 }))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { setQuery(v); setStats(s => ({ ...s, computes: s.computes + 1 })) }, delay)
  }
  function accept(name: string) {
    setStats(s => ({ ...s, accepts: s.accepts + 1, saved: s.saved + Math.max(0, name.length - value.length) }))
    setValue('')
    setQuery('')
    setOpen(false)
    setPicked(p => (p.includes(name) ? p : [...p, name]))
    inputRef.current?.focus()
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const atEnd = e.currentTarget.selectionStart === value.length
    if ((e.key === 'Tab' || (e.key === 'ArrowRight' && atEnd)) && ghost) {
      e.preventDefault()
      setStats(s => ({ ...s, saved: s.saved + ghost.length }))
      setValue(top.name)
      setQuery(top.name)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return
      e.preventDefault()
      setOpen(true)
      setActive(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length)
    } else if (e.key === 'Enter' && open && top) {
      e.preventDefault()
      accept(top.name)
    } else if (e.key === 'Escape') setOpen(false)
    else if (e.key === 'Backspace' && !value && picked.length) setPicked(p => p.slice(0, -1))
  }

  const show = open && value.trim() !== '' && query === value
  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Package aria-hidden className="size-6 text-primary" />Pkgdex 依赖检索
        </div>
        <span className="font-mono text-sm text-muted-foreground">自动补全 · Autocomplete</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">aria-autocomplete="both" · 幽灵文本</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">敲两个字母，剩下的交给 Tab</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">输入 <span className="font-mono">re</span> 试试：前缀命中的包排在前面，按下载量排序；灰色幽灵文本是第一条建议的剩余部分，按 <Kbd>Tab</Kbd> 或 <Kbd>→</Kbd> 一键补全，<Kbd>Enter</Kbd> 加入依赖。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 rounded-xl border border-border bg-card p-6 sm:p-10">
          <label htmlFor="ac-input" className="text-sm font-strong">为项目添加依赖</label>
          <div className="relative mt-3">
            <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring">
              <Search aria-hidden className="size-5 text-muted-foreground" />
              {picked.map(p => (
                <span key={p} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-mono text-sm">
                  {p}<button type="button" aria-label={`移除 ${p}`} onClick={() => setPicked(x => x.filter(y => y !== p))} className="rounded-sm text-muted-foreground hover:text-foreground"><X aria-hidden className="size-3.5" /></button>
                </span>
              ))}
              <div className="relative min-w-40 flex-1 font-mono text-base">
                <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center whitespace-pre text-muted-foreground">
                  <span className="invisible">{value}</span>{show ? ghost : ''}
                </span>
                <input id="ac-input" ref={inputRef} value={value} onChange={e => change(e.currentTarget.value)} onKeyDown={onKeyDown} onBlur={() => setOpen(false)} onFocus={() => value && setOpen(true)}
                  role="combobox" aria-autocomplete="both" aria-expanded={show && items.length > 0} aria-controls="ac-list" aria-activedescendant={show && top ? `ac-${top.name}` : undefined}
                  autoComplete="off" spellCheck={false} placeholder={picked.length ? '' : '搜索 npm 包，例如 re、vi、date'} className="relative w-full bg-transparent py-1 outline-none placeholder:text-muted-foreground" />
              </div>
            </div>
            {show && items.length > 0 && (
              <ul id="ac-list" role="listbox" aria-label="建议" className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                {items.map((p, i) => {
                  const at = p.name.indexOf(query.trim().toLowerCase())
                  const n = query.trim().length
                  return (
                    <li key={p.name} id={`ac-${p.name}`} role="option" aria-selected={i === active} onMouseDown={e => { e.preventDefault(); accept(p.name) }} onMouseMove={() => setActive(i)}
                      className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 aria-selected:bg-accent aria-selected:text-accent-foreground">
                      <Package aria-hidden className="size-4 text-muted-foreground" />
                      <span className="font-mono text-sm">{p.name.slice(0, at)}<span className="font-strong text-primary">{p.name.slice(at, at + n)}</span>{p.name.slice(at + n)}</span>
                      <span className="hidden flex-1 truncate text-sm text-muted-foreground sm:block">{p.desc}</span>
                      <span className={cn('rounded-sm px-1.5 font-mono text-xs', at === 0 ? 'bg-muted text-foreground' : 'text-muted-foreground')}>{at === 0 ? '前缀' : '包含'}</span>
                      <span className="w-16 text-right font-mono text-xs text-muted-foreground tabular-nums">{p.dl} 万</span>
                    </li>
                  )
                })}
              </ul>
            )}
            {show && !items.length && <p className="mt-3 text-sm text-muted-foreground">没有以「{value}」开头的包，开启“包含匹配”可放宽规则。</p>}
          </div>
          <div className="mt-6 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><Kbd>Tab</Kbd><ArrowRight aria-hidden className="size-4" />采纳幽灵文本</span>
            <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd>切换建议</span>
            <span className="flex items-center gap-1.5"><CornerDownLeft aria-hidden className="size-4" />加入依赖</span>
            <span className="flex items-center gap-1.5"><Kbd>Esc</Kbd>收起</span>
          </div>
          <pre className="mt-8 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm text-muted-foreground">{`"dependencies": {\n${picked.map(p => `  "${p}": "latest"`).join(',\n')}\n}`}</pre>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-xs">
            <dt>按键次数</dt><dd className="text-right tabular-nums">{stats.keys}</dd>
            <dt>建议计算</dt><dd className="text-right text-primary tabular-nums">{stats.computes}</dd>
            <dt>采纳建议</dt><dd className="text-right tabular-nums">{stats.accepts}</dd>
            <dt>少敲字符</dt><dd className="text-right text-primary tabular-nums">{stats.saved}</dd>
          </dl>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">输入防抖 debounce<span className="font-mono text-primary tabular-nums">{delay} ms</span></span>
            <input type="range" min={0} max={600} step={20} value={delay} onChange={e => setDelay(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">最多建议 maxItems<span className="font-mono text-primary tabular-nums">{max}</span></span>
            <input type="range" min={1} max={10} step={1} value={max} onChange={e => setMax(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={contains} onClick={() => setContains(!contains)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-primary aria-pressed:text-primary">包含匹配（前缀之后补充）</button>
          <button type="button" onClick={() => { setPicked([]); setStats({ keys: 0, computes: 0, accepts: 0, saved: 0 }) }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <X aria-hidden size={16} />清空依赖与统计
          </button>
          <p className="text-sm text-muted-foreground">忌用：自由文本（如密码、正文）或候选集极大且无排序时不要强推建议。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>debounce: {delay}ms</span><span>maxItems: {max}</span><span>accept: Tab / ArrowRight</span><span>前缀优先{contains ? ' + 包含次之' : ''}</span>
      </footer>
    </main>
  )
}
