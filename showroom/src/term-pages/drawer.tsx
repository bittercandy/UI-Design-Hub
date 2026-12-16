import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Archive, FileText, Inbox, Mail, Menu, Send, Settings, Star, Tag, Trash2, X } from 'lucide-react'
import { cn } from '../lib/cn'

// 抽屉 · Drawer —— 「Postbox」邮件客户端：侧边滑出导航 + 遮罩聚焦；Esc、点遮罩或反向拖动过 35% 即关闭
const FOLDERS = [
  { id: 'inbox', name: '收件箱', icon: Inbox, n: 12 }, { id: 'star', name: '星标', icon: Star, n: 3 }, { id: 'sent', name: '已发送', icon: Send, n: 0 },
  { id: 'draft', name: '草稿', icon: FileText, n: 2 }, { id: 'archive', name: '归档', icon: Archive, n: 0 }, { id: 'trash', name: '废纸篓', icon: Trash2, n: 0 }
]
const LABELS = [['工作', 'bg-chart-1'], ['家庭', 'bg-chart-2'], ['旅行', 'bg-chart-4']] as const
const MAILS = [
  { from: '航旅纵横', sub: '您的航班 MU5101 已开放值机', time: '09:24', folder: 'inbox', unread: true },
  { from: '林岚', sub: '回复：首页改版评审结论', time: '08:51', folder: 'inbox', unread: true },
  { from: 'GitLab', sub: '[web] 合并请求 !482 已通过', time: '昨天', folder: 'inbox', unread: false },
  { from: '物业服务中心', sub: '12 月水电费账单', time: '昨天', folder: 'inbox', unread: false },
  { from: '妈妈', sub: '周末回家吃饭吗', time: '周六', folder: 'star', unread: false },
  { from: '我', sub: '季度 OKR 草稿 v3', time: '周五', folder: 'draft', unread: false }
]
const SIDES = { 左侧: 'left', 右侧: 'right' } as const
type SideId = keyof typeof SIDES
const WIDTH = 300

export default function DrawerMailClient() {
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState<SideId>('左侧')
  const [push, setPush] = useState(false)
  const [folder, setFolder] = useState('inbox')
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<number | null>(null)
  const panel = useRef<HTMLElement>(null)
  const left = SIDES[side] === 'left'

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    panel.current?.querySelector<HTMLElement>('button')?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // 反向拖动：只允许朝“关闭”方向位移，松手时超过宽度 35% 则关闭
  const onDown = (e: ReactPointerEvent<HTMLElement>) => { if ((e.target as HTMLElement).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); start.current = e.clientX; setDragging(true) }
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (start.current === null) return
    const d = e.clientX - start.current
    setDx(left ? Math.min(0, d) : Math.max(0, d))
  }
  const onUp = () => {
    if (start.current === null) return
    start.current = null
    setDragging(false)
    if (Math.abs(dx) > WIDTH * 0.35) setOpen(false)
    setDx(0)
  }
  const shown = open ? dx : left ? -WIDTH : WIDTH
  const progress = open ? 1 - Math.abs(dx) / WIDTH : 0
  const list = MAILS.filter(m => m.folder === folder)
  const F = FOLDERS.find(f => f.id === folder)!

  return (
    <div className="mx-auto grid w-full max-w-[1680px] items-center gap-12 bg-muted px-6 py-12 text-foreground lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-12">
      <section>
        <p className="text-sm text-primary">Postbox · 移动邮件</p>
        <h1 className="sr-h mt-2 text-5xl leading-tight">导航收进抽屉，<br />屏幕留给邮件</h1>
        <p className="mt-4 max-w-md text-lg text-muted-foreground">点左上角菜单滑出文件夹抽屉。关闭方式有三种：Esc、点遮罩、或者把抽屉往回拖过 35%。</p>
      </section>

      <div className="relative mx-auto h-176 w-96 max-w-full overflow-hidden rounded-4xl border-8 border-foreground bg-background shadow-2xl">
        <div className="flex h-full flex-col transition-transform duration-300 ease-out" style={{ transform: push ? `translateX(${(left ? 1 : -1) * progress * WIDTH * 0.6}px)` : 'none', transitionDuration: dragging ? '0ms' : undefined }}>
          <header className="flex items-center gap-3 border-b border-border px-4 pt-9 pb-3">
            <button type="button" aria-label="打开文件夹抽屉" aria-expanded={open} onClick={() => setOpen(true)} className={cn('rounded-full p-2 hover:bg-muted', !left && 'order-last ml-auto')}><Menu className="size-5" /></button>
            <span className="text-lg font-strong">{F.name}</span>
            <span className={cn('rounded-full bg-primary/12 px-2 text-xs text-primary', left && 'ml-auto')}>{list.filter(m => m.unread).length} 未读</span>
          </header>
          <ul className="flex-1 divide-y divide-border overflow-y-auto">
            {list.length ? list.map(m => (
              <li key={m.sub} className="flex gap-3 px-4 py-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-strong">{m.from.slice(0, 1)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between"><span className={cn('truncate text-sm', m.unread && 'font-strong')}>{m.from}</span><span className="text-xs text-muted-foreground">{m.time}</span></span>
                  <span className={cn('block truncate text-sm', m.unread ? 'text-foreground' : 'text-muted-foreground')}>{m.sub}</span>
                </span>
                {m.unread && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
              </li>
            )) : <li className="flex flex-col items-center gap-2 py-20 text-muted-foreground"><Mail className="size-8" aria-hidden />这里空空如也</li>}
          </ul>
        </div>

        <button type="button" aria-label="关闭抽屉" tabIndex={-1} onClick={() => setOpen(false)}
          className={cn('absolute inset-0 z-10 bg-overlay transition-opacity duration-300', open ? 'pointer-events-auto' : 'pointer-events-none')} style={{ opacity: progress * 0.9 }} />

        <aside ref={panel} role="dialog" aria-modal="true" aria-label="文件夹" aria-hidden={!open} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          className={cn('absolute inset-y-0 z-20 flex touch-pan-y flex-col bg-sidebar text-sidebar-foreground shadow-2xl', left ? 'left-0' : 'right-0', !dragging && 'transition-transform duration-[280ms] ease-[cubic-bezier(.32,.72,0,1)]')}
          style={{ width: `min(85%, ${WIDTH}px)`, transform: `translateX(${shown}px)` }}>
          <div className="flex items-center justify-between px-5 pt-10 pb-4">
            <span className="flex items-center gap-2 text-lg font-strong"><Mail className="size-5 text-sidebar-primary" aria-hidden />Postbox</span>
            <button type="button" aria-label="关闭" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-sidebar-accent"><X className="size-5" /></button>
          </div>
          <nav className="flex-1 space-y-0.5 px-3">
            {FOLDERS.map(f => (
              <button key={f.id} type="button" tabIndex={open ? 0 : -1} aria-current={folder === f.id ? 'page' : undefined} onClick={() => { setFolder(f.id); setOpen(false) }}
                className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm', folder === f.id ? 'bg-sidebar-primary text-sidebar-primary-foreground' : 'hover:bg-sidebar-accent')}>
                <f.icon className="size-4" aria-hidden />{f.name}{f.n > 0 && <span className="sr-num ml-auto text-xs opacity-80">{f.n}</span>}
              </button>
            ))}
            <p className="px-3 pt-6 pb-2 text-xs text-muted-foreground">标签</p>
            {LABELS.map(([l, tone]) => <p key={l} className="flex items-center gap-3 px-3 py-2 text-sm"><Tag className="size-4" aria-hidden /><span className={cn('size-2 rounded-full', tone)} />{l}</p>)}
          </nav>
          <p className="flex items-center gap-2 border-t border-sidebar-border px-5 py-4 text-sm"><Settings className="size-4" aria-hidden />设置 · 按住空白处可拖动关闭</p>
        </aside>
      </div>

      <aside className="sr-card space-y-4 p-6">
        <p className="font-strong">调参 · 抽屉</p>
        <div className="flex flex-wrap gap-2 text-sm">
          {(Object.keys(SIDES) as SideId[]).map(s => <button key={s} type="button" aria-pressed={side === s} onClick={() => { setSide(s); setOpen(false) }} className={cn('rounded-full px-3 py-1', side === s ? 'bg-foreground text-background' : 'bg-muted')}>{s}</button>)}
          <button type="button" aria-pressed={push} onClick={() => setPush(!push)} className={cn('rounded-full px-3 py-1', push ? 'bg-foreground text-background' : 'bg-muted')}>推挤内容</button>
          <button type="button" onClick={() => setOpen(!open)} className="rounded-full bg-primary px-3 py-1 text-primary-foreground">{open ? '关闭抽屉' : '打开抽屉'}</button>
        </div>
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">打开程度 <span className="sr-num">{Math.round(progress * 100)}%</span></p>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${progress * 100}%` }} /></div>
        </div>
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          <li>宽度 min(85%, 300px)</li>
          <li>280ms cubic-bezier(.32,.72,0,1)</li>
          <li>遮罩 overlay，随拖动同步淡出</li>
        </ul>
        <p className="text-xs text-muted-foreground">桌面端主导航宜常驻侧栏；关键入口不要藏进抽屉。</p>
      </aside>
    </div>
  )
}
