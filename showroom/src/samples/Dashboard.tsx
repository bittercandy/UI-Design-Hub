import { useMemo, useState } from 'react'
import {
  ArrowDownRight, ArrowUpDown, ArrowUpRight, Bell, ChevronLeft, ChevronRight, Download, Ellipsis, Eye, LayoutGrid,
  Menu as MenuIcon, PackageCheck, Plus, Search, Truck, Undo2, X
} from 'lucide-react'
import { Badge, Dot, type Tone } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/form'
import { Avatar } from '../components/ui/misc'
import { Menu, MenuItem } from '../components/ui/overlay'
import { categories, kpis, nav, orders, org, trend, weeks, type OrderStatus } from '../fixtures/dashboard'
import { cn } from '../lib/cn'

const statusTone: Record<OrderStatus, Tone> = { 已签收: 'success', 运输中: 'info', 待审核: 'warning', 异常: 'destructive', 已取消: 'outline' }
const yuan = (n: number) => '¥' + n.toLocaleString('zh-CN')

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-overlay lg:hidden" onClick={onClose} />}
      <aside className={cn('sr-sidebar fixed inset-y-0 left-0 z-40 flex w-60 flex-col transition-transform lg:static lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-14 items-center gap-2.5 px-5">
          <span className="inline-flex size-7 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground"><PackageCheck className="size-4" /></span>
          <div className="leading-tight">
            <p className="sr-h text-sm">{org.name}</p>
            <p className="text-xs text-muted-foreground">{org.unit}</p>
          </div>
          <button type="button" aria-label="收起导航" onClick={onClose} className="ml-auto rounded-sm p-1 lg:hidden max-md:min-h-touch max-md:min-w-touch"><X className="size-4" /></button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {nav.map(group => (
            <div key={group.group} className="mt-4 first:mt-1">
              <p className="px-2 pb-1 text-xs text-muted-foreground">{group.group}</p>
              {group.items.map(item => (
                <a key={item.id} href="#" onClick={e => e.preventDefault()} aria-current={item.active ? 'page' : undefined}
                  className={cn('flex h-control-sm items-center gap-2 rounded-md px-2 text-sm max-md:min-h-touch',
                    item.active ? 'bg-sidebar-primary text-sidebar-primary-foreground font-strong' : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground')}>
                  <span className="flex-1">{item.label}</span>
                  {item.badge != null && <span className={cn('sr-num rounded-sm px-1.5 text-xs', item.active ? 'bg-sidebar-primary-foreground/20' : 'bg-sidebar-accent text-sidebar-accent-foreground')}>{item.badge}</span>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="sr-rule flex items-center gap-2.5 px-5 py-3">
          <Avatar name={org.user} tone={0} size="sm" />
          <div className="leading-tight">
            <p className="text-sm font-strong">{org.user}</p>
            <p className="text-xs text-muted-foreground">{org.role}</p>
          </div>
        </div>
      </aside>
    </>
  )
}

function LineChart() {
  const W = 600, H = 220, P = { l: 44, r: 12, t: 12, b: 28 }
  const max = 5000
  const x = (i: number) => P.l + (i * (W - P.l - P.r)) / (weeks.length - 1)
  const y = (v: number) => P.t + (1 - v / max) * (H - P.t - P.b)
  const strokes = ['stroke-chart-1', 'stroke-chart-2', 'stroke-chart-3']
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="近 12 周各仓出库单量折线图">
      {[0, 1000, 2000, 3000, 4000, 5000].map(v => (
        <g key={v}>
          <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="stroke-border" strokeDasharray={v ? '3 4' : undefined} />
          <text x={P.l - 8} y={y(v) + 4} textAnchor="end" className="sr-num fill-muted-foreground text-xs">{v ? v / 1000 + 'k' : 0}</text>
        </g>
      ))}
      {weeks.map((w, i) => i % 2 === 0 && (
        <text key={w} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-xs">{w.replace('第 ', 'W').replace(' 周', '')}</text>
      ))}
      {trend.map((s, si) => (
        <g key={s.name}>
          <polyline fill="none" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" className={strokes[si]}
            points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
          <circle cx={x(s.values.length - 1)} cy={y(s.values[s.values.length - 1])} r={3.5} className={cn(strokes[si], 'fill-card')} strokeWidth={2} />
        </g>
      ))}
    </svg>
  )
}

function BarChart() {
  const max = 14000
  const fills = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5']
  return (
    <div className="flex flex-col gap-3" role="img" aria-label="本月各品类出库件数柱状图">
      {categories.map((c, i) => (
        <div key={c.name} className="grid grid-cols-[3rem_1fr_4.5rem] items-center gap-3 text-sm">
          <span className="text-muted-foreground">{c.name}</span>
          <span className="h-3 overflow-hidden rounded-sm bg-muted">
            <span className={cn('block h-full rounded-sm', fills[i])} style={{ width: `${(c.value / max) * 100}%` }} />
          </span>
          <span className="sr-num text-right">{c.value.toLocaleString('zh-CN')}</span>
        </div>
      ))}
    </div>
  )
}

const FILTERS: ('全部' | OrderStatus)[] = ['全部', '待审核', '运输中', '异常', '已签收', '已取消']

function OrdersTable() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('全部')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: 'amount' | 'time'; dir: 1 | -1 }>({ key: 'time', dir: -1 })
  const [menu, setMenu] = useState<string | null>(null)
  const rows = useMemo(() => orders
    .filter(o => filter === '全部' || o.status === filter)
    .filter(o => !query || o.customer.includes(query) || o.id.includes(query))
    .sort((a, b) => (sort.key === 'amount' ? a.amount - b.amount : a.time.localeCompare(b.time)) * sort.dir), [filter, query, sort])
  const sortBy = (key: 'amount' | 'time') => setSort(s => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : -1 }))
  const Th = ({ k, children, className }: { k?: 'amount' | 'time'; children: string; className?: string }) => (
    <th scope="col" className={cn('px-4 py-2 text-left text-xs font-strong text-muted-foreground', className)}
      aria-sort={k && sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
      {k ? <button type="button" onClick={() => sortBy(k)} className="inline-flex items-center gap-1 hover:text-foreground">{children}<ArrowUpDown className="size-3.5" /></button> : children}
    </th>
  )
  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div>
          <CardTitle>最近订单</CardTitle>
          <CardDescription>共 {orders.length} 条，按下单时间倒序</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-44 max-sm:w-36">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="客户或订单号" className="h-control-sm pl-8 text-sm" aria-label="搜索订单" />
          </div>
          <Button variant="outline" size="sm"><Download className="size-4" />导出</Button>
        </div>
      </CardHeader>
      <div className="flex gap-1.5 overflow-x-auto px-5 pb-3">
        {FILTERS.map(f => (
          <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={cn('rounded-full border px-3 py-1 text-xs whitespace-nowrap max-md:min-h-touch',
              filter === f ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground')}>{f}</button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-3xl border-collapse">
          <thead className="bg-muted/60">
            <tr><Th>订单号</Th><Th>客户</Th><Th>仓库</Th><Th k="amount" className="text-right">金额</Th><Th>状态</Th><Th k="time">下单时间</Th><Th className="w-12"> </Th></tr>
          </thead>
          <tbody>
            {rows.map(o => (
              <tr key={o.id} className="h-row border-t border-border hover:bg-accent/50">
                <td className="sr-num px-4 text-sm">{o.id}</td>
                <td className="px-4 text-sm">{o.customer}</td>
                <td className="px-4 text-sm text-muted-foreground">{o.warehouse}</td>
                <td className="sr-num px-4 text-right text-sm">{yuan(o.amount)}</td>
                <td className="px-4"><Badge tone={statusTone[o.status]} subtle><Dot tone={statusTone[o.status]} />{o.status}</Badge></td>
                <td className="sr-num px-4 text-sm text-muted-foreground">{o.time}</td>
                <td className="relative px-2">
                  <Button variant="ghost" size="icon" aria-label={`${o.id} 更多操作`} onClick={() => setMenu(m => m === o.id ? null : o.id)}><Ellipsis className="size-4" /></Button>
                  <Menu open={menu === o.id} className="top-full right-2">
                    <MenuItem icon={<Eye className="size-4" />} onClick={() => setMenu(null)}>查看详情</MenuItem>
                    <MenuItem icon={<Truck className="size-4" />} onClick={() => setMenu(null)}>追踪物流</MenuItem>
                    <MenuItem icon={<Undo2 className="size-4" />} danger onClick={() => setMenu(null)}>取消订单</MenuItem>
                  </Menu>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">没有符合条件的订单，换个筛选条件试试。</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="sr-rule flex items-center justify-between px-5 py-3 text-sm text-muted-foreground">
        <span>第 1 页，共 6 页</span>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" aria-label="上一页" disabled><ChevronLeft className="size-4" /></Button>
          <Button variant="outline" size="icon" aria-label="下一页"><ChevronRight className="size-4" /></Button>
        </div>
      </div>
    </Card>
  )
}

export default function Dashboard() {
  const [open, setOpen] = useState(false)
  return (
    <div className="sr-page flex min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sr-topbar sticky top-0 z-20 flex h-14 items-center gap-3 px-6 max-md:px-3">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="打开导航" onClick={() => setOpen(true)}><MenuIcon className="size-5" /></Button>
          <div className="relative max-w-sm flex-1 max-md:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="搜索订单、SKU、客户…" className="pl-9" aria-label="全局搜索" />
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="搜索"><Search className="size-5" /></Button>
            <span className="relative">
              <Button variant="ghost" size="icon" aria-label="通知，6 条未读"><Bell className="size-5" /></Button>
              <span className="pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive" />
            </span>
            <Avatar name={org.user} tone={0} size="sm" />
          </div>
        </header>

        <main className="flex flex-col gap-6 p-6 max-md:gap-4 max-md:p-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <nav aria-label="面包屑" className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <a href="#" onClick={e => e.preventDefault()} className="hover:text-foreground">{org.unit}</a>
                <ChevronRight className="size-3.5" />
                <span className="text-foreground">工作台</span>
              </nav>
              <h1 className="mt-1 text-2xl">早上好，{org.user.slice(1)}</h1>
              <p className="text-sm text-muted-foreground">12 月 15 日 · 今日已出库 1,284 单，另有 6 条异常超过 24 小时未处理</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline"><LayoutGrid className="size-4" />自定义看板</Button>
              <Button><Plus className="size-4" />新建入库预约</Button>
            </div>
          </div>

          <section aria-label="核心指标" className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1 max-md:gap-3">
            {kpis.map(k => (
              <Card key={k.label} className="p-5 max-md:p-4">
                <p className="text-sm text-muted-foreground">{k.label}</p>
                <p className="sr-num sr-h mt-2 text-3xl">{k.value}</p>
                <p className="mt-2 flex items-center gap-1.5 text-xs">
                  <span className={cn('inline-flex items-center gap-0.5 font-strong', k.trend === 'up' ? 'text-success' : 'text-destructive')}>
                    {k.trend === 'up' ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{k.delta}
                  </span>
                  <span className="text-muted-foreground">{k.note}</span>
                </p>
              </Card>
            ))}
          </section>

          <section className="grid grid-cols-[1.6fr_1fr] gap-4 max-lg:grid-cols-1 max-md:gap-3">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>各仓出库趋势</CardTitle>
                  <CardDescription>近 12 周，单位：单</CardDescription>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {trend.map((s, i) => (
                    <span key={s.name} className="inline-flex items-center gap-1.5">
                      <span className={cn('inline-block h-0.5 w-3 rounded-full', ['bg-chart-1', 'bg-chart-2', 'bg-chart-3'][i])} />{s.name}
                    </span>
                  ))}
                </div>
              </CardHeader>
              <CardContent><LineChart /></CardContent>
            </Card>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>品类出库件数</CardTitle>
                  <CardDescription>本月累计，单位：件</CardDescription>
                </div>
              </CardHeader>
              <CardContent><BarChart /></CardContent>
            </Card>
          </section>

          <OrdersTable />
        </main>
      </div>
    </div>
  )
}
