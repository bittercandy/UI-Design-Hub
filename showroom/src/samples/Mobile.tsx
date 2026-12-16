import { useMemo, useState } from 'react'
import {
  Bell, Calendar, Check, CheckCircle2, ChevronRight, Clock, FileText, Home,
  MapPin, Plus, Receipt, Search, User, X
} from 'lucide-react'
import { Badge, Dot, type Tone } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Input } from '../components/ui/form'
import { Avatar } from '../components/ui/misc'
import { cn } from '../lib/cn'

type MobileCategory = '外勤' | '报销' | '审批' | '日程'
type MobileTab = 'home' | 'schedule' | 'expense' | 'profile'

interface MobileTask {
  id: string
  title: string
  meta: string
  location: string
  time: string
  category: MobileCategory
  tone: Tone
  amount?: string
  done: boolean
}

const INITIAL_TASKS: MobileTask[] = [
  {
    id: 'M-01', title: '华东冷链仓盘点复核', meta: '需现场核对温湿度记录表',
    location: '嘉定物流园 B2 栋', time: '09:30', category: '外勤', tone: 'info', done: false
  },
  {
    id: 'M-02', title: '差旅高铁票与住宿报销单', meta: '共 4 张发票已自动 OCR 识别',
    location: '财务中心', time: '11:15', category: '报销', tone: 'warning', amount: '¥1,486.00', done: false
  },
  {
    id: 'M-03', title: 'Q4 运力补充协议盖章确认', meta: '法务已审阅通过，待最终签批',
    location: '线上审批', time: '14:00', category: '审批', tone: 'destructive', done: false
  },
  {
    id: 'M-04', title: '华南仓周度例会同步', meta: '对齐双十二后退货逆向时效',
    location: '会议室 3F-02', time: '16:30', category: '日程', tone: 'success', done: true
  },
  {
    id: 'M-05', title: '供应商入库异常现场回访', meta: '核查批次 #2026-1215 外箱破损',
    location: '昆山中转站', time: '17:45', category: '外勤', tone: 'info', done: false
  }
]

const FILTERS: ('全部' | MobileCategory)[] = ['全部', '外勤', '报销', '审批', '日程']

const TABS: { id: MobileTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: '今日', icon: Home },
  { id: 'schedule', label: '日程', icon: Calendar },
  { id: 'expense', label: '报销', icon: Receipt },
  { id: 'profile', label: '我的', icon: User }
]

export default function Mobile() {
  const [tasks, setTasks] = useState<MobileTask[]>(INITIAL_TASKS)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('全部')
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<MobileTab>('home')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')

  const visible = useMemo(() => tasks
    .filter(t => filter === '全部' || t.category === filter)
    .filter(t => !query || t.title.includes(query) || t.location.includes(query)), [tasks, filter, query])

  const doneCount = tasks.filter(t => t.done).length
  const progressPct = Math.round((doneCount / Math.max(1, tasks.length)) * 100)

  const toggleDone = (id: string) =>
    setTasks(list => list.map(t => (t.id === id ? { ...t, done: !t.done } : t)))

  const addQuickTask = () => {
    const title = draftTitle.trim()
    if (!title) return
    setTasks(list => [
      {
        id: `M-0${list.length + 1}`,
        title,
        meta: '移动端快速新建事项',
        location: '当前定位',
        time: '刚刚',
        category: '外勤',
        tone: 'info',
        done: false
      },
      ...list
    ])
    setDraftTitle('')
    setSheetOpen(false)
  }

  return (
    <div className="sr-page min-h-screen bg-surface-sunken/40">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background shadow-sm">
        <header className="sr-topbar sticky top-0 z-20 flex h-14 items-center gap-3 px-4">
          <Avatar name="林清禾" tone={1} size="sm" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="sr-h truncate text-sm">移动外勤助手</p>
            <p className="truncate text-xs text-muted-foreground">12 月 15 日 · 嘉定物流园</p>
          </div>
          <span className="relative">
            <Button variant="ghost" size="icon" aria-label="通知，2 条未读" className="min-h-touch min-w-touch">
              <Bell className="size-5" />
            </Button>
            <span className="pointer-events-none absolute top-2 right-2 size-2 rounded-full bg-destructive" />
          </span>
        </header>

        <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-24">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="搜索任务、地点或报销单…"
              aria-label="搜索移动事项"
              className="min-h-touch pl-9"
            />
          </div>

          <section aria-label="今日概览" className="grid grid-cols-2 gap-3">
            <Card className="p-3.5">
              <p className="text-xs text-muted-foreground">今日完成度</p>
              <p className="sr-num sr-h mt-1 text-2xl">{doneCount}/{tasks.length}</p>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-chart-1 transition-all" style={{ width: `${progressPct}%` }} />
              </div>
              <p className="sr-num mt-1.5 text-xs text-muted-foreground">已完成 {progressPct}%</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-xs text-muted-foreground">本月待报销</p>
              <p className="sr-num sr-h mt-1 text-2xl">¥3,240</p>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-2/3 rounded-full bg-chart-2" />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">额度剩余 34%</p>
            </Card>
          </section>

          <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="事项分类">
            {FILTERS.map(f => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={cn(
                  'min-h-touch rounded-full border px-3.5 text-xs whitespace-nowrap transition-colors',
                  filter === f
                    ? 'border-primary bg-primary text-primary-foreground font-strong'
                    : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )}
              >
                {f}
              </button>
            ))}
          </div>

          <section aria-label="事项列表" className="flex flex-col gap-2.5">
            {visible.map(item => (
              <Card key={item.id} className={cn('transition-opacity', item.done && 'opacity-65')}>
                <CardContent className="flex items-start gap-3 p-3.5">
                  <button
                    type="button"
                    onClick={() => toggleDone(item.id)}
                    aria-label={`标记 ${item.title} ${item.done ? '未完成' : '已完成'}`}
                    aria-pressed={item.done}
                    className={cn(
                      'mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                      item.done
                        ? 'border-success bg-success text-success-foreground'
                        : 'border-border bg-background hover:border-primary'
                    )}
                  >
                    {item.done && <Check className="size-3.5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('text-sm font-strong leading-snug', item.done && 'line-through')}>
                        {item.title}
                      </p>
                      <Badge tone={item.tone} subtle className="shrink-0">
                        <Dot tone={item.tone} />
                        {item.category}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{item.meta}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        <span className="sr-num">{item.time}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {item.location}
                      </span>
                      {item.amount && (
                        <span className="sr-num ml-auto font-strong text-foreground">{item.amount}</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {visible.length === 0 && (
              <Card className="p-8 text-center">
                <CheckCircle2 className="mx-auto size-7 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">当前筛选下没有待办事项</p>
              </Card>
            )}
          </section>

          <Card className="p-3.5">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="flex min-h-touch w-full items-center gap-3 text-left"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-md bg-brand/15 text-brand">
                <FileText className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-strong">离线草稿箱</p>
                <p className="text-xs text-muted-foreground">2 份现场巡检照片将在连网后自动同步</p>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          </Card>
        </main>

        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-30 mx-auto flex max-w-md justify-end px-4">
          <Button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="新建事项"
            className="pointer-events-auto h-12 rounded-full px-4 shadow-md"
          >
            <Plus className="size-4" />
            记一笔
          </Button>
        </div>

        <nav
          aria-label="底部主导航"
          className="sr-rule sticky bottom-0 z-20 grid grid-cols-4 bg-card/95 backdrop-blur-sm"
        >
          {TABS.map(item => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-touch flex-col items-center justify-center gap-0.5 py-2 text-xs transition-colors',
                  active ? 'text-primary font-strong' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="size-5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        {sheetOpen && (
          <div className="fixed inset-0 z-40 flex items-end justify-center bg-overlay p-0">
            <div className="w-full max-w-md rounded-t-xl border border-border bg-card p-5 shadow-lg">
              <div className="flex items-center justify-between">
                <h2 className="sr-h text-base">快速新建外勤事项</h2>
                <Button variant="ghost" size="icon" aria-label="关闭抽屉" onClick={() => setSheetOpen(false)}>
                  <X className="size-4" />
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">自动附带当前定位与时间戳，支持弱网离线暂存。</p>
              <div className="mt-4 flex flex-col gap-3">
                <Input
                  value={draftTitle}
                  onChange={e => setDraftTitle(e.target.value)}
                  placeholder="例如：复检冷链车厢封条编号"
                  aria-label="事项标题"
                  className="min-h-touch"
                />
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1 min-h-touch" onClick={() => setSheetOpen(false)}>取消</Button>
                  <Button className="flex-1 min-h-touch" onClick={addQuickTask}>保存事项</Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
