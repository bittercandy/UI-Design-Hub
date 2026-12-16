import { useState } from 'react'
import { ChevronDown, Copy, Download, FilePlus, FolderOpen, Frame, Image, Link2, Mail, PenTool, RotateCcw, Shapes, Share2, Square, TriangleAlert, Type, Users } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 缩放动画 · Scale —— 「Pixelboard」设计工具：菜单从触发按钮的位置放大展开，建立因果联系
const MENUS = [
  { label: '文件', icon: FolderOpen, origin: 'top left', align: 'left-0', items: [{ i: FilePlus, t: '新建画板' }, { i: FolderOpen, t: '打开最近' }, { i: Download, t: '导出 PNG' }] },
  { label: '插入', icon: Shapes, origin: 'top', align: 'left-1/2', shift: true, items: [{ i: Square, t: '矩形' }, { i: Type, t: '文本' }, { i: Image, t: '图片' }, { i: PenTool, t: '钢笔' }] },
  { label: '分享', icon: Share2, origin: 'top right', align: 'right-0', items: [{ i: Link2, t: '复制链接' }, { i: Users, t: '邀请协作者' }, { i: Mail, t: '邮件发送' }, { i: Copy, t: '创建副本' }] }
]

export default function ScaleToolbar() {
  const reduced = useReducedMotion()
  const [open, setOpen] = useState<number | null>(null)
  const [from, setFrom] = useState(0.9)
  const [duration, setDuration] = useState(240)
  const [center, setCenter] = useState(false)
  const [last, setLast] = useState(1)
  const cheap = from < 0.5

  function toggle(i: number) {
    setLast(i)
    setOpen(o => (o === i ? null : i))
  }
  function replay() {
    setOpen(null)
    window.setTimeout(() => setOpen(last), 220)
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Frame aria-hidden className="size-6 text-primary" />Pixelboard
        </div>
        <span className="font-mono text-sm text-muted-foreground">缩放动画 · Scale</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">transform-origin = 触发点</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">菜单从按钮“长”出来，而不是凭空弹出</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">左菜单以左上角为原点，中间菜单以顶边中点，右菜单以右上角。按下按钮时还有一个 0.96 的轻压反馈。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="设计工具界面" className="relative min-h-112 min-w-0 rounded-xl border border-border bg-muted">
          <div className="flex items-center justify-between gap-2 rounded-t-xl border-b border-border bg-card px-3 py-2">
            {MENUS.map((m, i) => {
              const Icon = m.icon
              return (
                <div key={m.label} className="relative">
                  <button
                    type="button"
                    aria-expanded={open === i}
                    aria-haspopup="menu"
                    onClick={() => toggle(i)}
                    className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-transform duration-100 hover:bg-accent active:scale-[0.96] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground"
                  >
                    <Icon aria-hidden className="size-4" />{m.label}<ChevronDown aria-hidden className="size-3" />
                  </button>
                  <ul
                    role="menu"
                    aria-label={m.label}
                    className={cn('absolute top-full z-20 mt-2 grid w-52 gap-0.5 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg transition-[opacity,transform,visibility]', m.align)}
                    style={{
                      transformOrigin: center ? 'center' : m.origin,
                      transform: `${'shift' in m ? 'translateX(-50%) ' : ''}scale(${open === i ? 1 : from})`,
                      opacity: open === i ? 1 : 0,
                      visibility: open === i ? 'visible' : 'hidden',
                      transitionDuration: `${reduced ? 0 : open === i ? duration : 150}ms`,
                      transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)'
                    }}
                  >
                    {m.items.map(({ i: ItemIcon, t }) => (
                      <li key={t} role="menuitem" tabIndex={-1} onClick={() => setOpen(null)} className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent">
                        <ItemIcon aria-hidden className="size-4 text-muted-foreground" />{t}
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
          <div className="grid place-items-center p-10">
            <div className="grid aspect-video w-full max-w-lg place-items-center rounded-lg border border-dashed border-border bg-card text-muted-foreground">
              <span className="flex items-center gap-2 text-sm"><Frame aria-hidden className="size-4" />画板 1 · 1440 × 900</span>
            </div>
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">起始缩放<span className="font-mono text-primary tabular-nums">scale({from.toFixed(2)})</span></span>
            <input type="range" min={0} max={1} step={0.02} value={from} onChange={e => setFrom(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">入场时长<span className="font-mono text-primary tabular-nums">{duration} ms</span></span>
            <input type="range" min={120} max={600} step={20} value={duration} onChange={e => setDuration(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <div role="group" aria-label="缩放原点" className="flex gap-2">
            <button type="button" aria-pressed={!center} onClick={() => setCenter(false)} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">触发点原点</button>
            <button type="button" aria-pressed={center} onClick={() => setCenter(true)} className="flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">中心原点</button>
          </div>
          {(cheap || center) && (
            <p className="flex gap-2 rounded-lg border border-warning p-3 text-sm"><TriangleAlert aria-hidden className="size-4 shrink-0 text-warning" />{cheap ? '起始缩放过小：菜单像从一个点炸开，显得突兀廉价。' : '中心原点：锚定菜单与按钮失去了因果联系。'}</p>
          )}
          <button type="button" onClick={replay} disabled={reduced} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50">
            <RotateCcw aria-hidden size={16} />重播「{MENUS[last].label}」菜单
          </button>
          {reduced && <p className="text-sm text-muted-foreground">已开启“减少动态效果”：菜单直接出现。</p>}
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>scale({from.toFixed(2)}) → 1 + opacity</span><span>{duration}ms cubic-bezier(0.16, 1, 0.3, 1)</span><span>按压 scale(0.96)</span>
      </footer>
    </main>
  )
}
