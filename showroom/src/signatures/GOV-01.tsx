import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, Archive, CheckCircle2, ClipboardCheck, FileSignature, FileText, Inbox,
  Landmark, Search, Send, Stamp, Undo2, Users
} from 'lucide-react'
import { Badge, type Tone } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Checkbox, Input, Textarea } from '../components/ui/form'
import { cn } from '../lib/cn'

type Status = '待批' | '已批' | '退回'
interface Doc {
  id: string
  no: string
  title: string
  from: string
  level: '平件' | '急件' | '特急'
  secret: '公开' | '内部' | '秘密'
  remain: number
  status: Status
  summary: string
}

const H = 3600
const isUrgent = (d: Doc) => d.status === '待批' && d.remain < 4 * H
const INITIAL: Doc[] = [
  { id: 'd1', no: '市政办发〔2026〕148号', title: '关于做好今冬明春城乡供暖保障工作的通知', from: '市住房和城乡建设局', level: '特急', secret: '内部', remain: 2 * H + 1260, status: '待批', summary: '请各区于 12 月 20 日前完成老旧小区供热管网排查，建立应急抢修台账并报市专班备案。' },
  { id: 'd2', no: '市政办函〔2026〕96号', title: '关于申请 2027 年度政务云扩容专项资金的请示', from: '市大数据管理局', level: '急件', secret: '内部', remain: 9 * H + 420, status: '待批', summary: '拟申请专项资金 1,280 万元，用于政务云算力扩容与等保三级测评，附可研报告一份。' },
  { id: 'd3', no: '市政办发〔2026〕151号', title: '关于印发《一网通办事项清单（2026 版）》的通知', from: '市政务服务中心', level: '平件', secret: '公开', remain: 46 * H, status: '待批', summary: '新增高频事项 37 项、取消证明材料 112 项，即日起在全市政务服务大厅统一实施。' },
  { id: 'd4', no: '市政办函〔2026〕102号', title: '关于调整城区部分公交线路走向的请示', from: '市交通运输局', level: '急件', secret: '公开', remain: 3 * H + 2900, status: '待批', summary: '因地铁 6 号线施工，拟临时调整 12 路、47 路走向，预计影响日均客流 1.6 万人次。' },
  { id: 'd5', no: '市政办发〔2026〕139号', title: '关于开展安全生产大检查“回头看”的通知', from: '市应急管理局', level: '平件', secret: '内部', remain: 70 * H, status: '已批', summary: '对前期检查发现的 214 项隐患逐项复核，整改不到位的纳入年度考核。' },
  { id: 'd6', no: '市政办函〔2026〕88号', title: '关于新建第三人民医院配套道路的请示', from: '市卫生健康委', level: '平件', secret: '公开', remain: 30 * H, status: '退回', summary: '配套道路红线与规划不一致，请会同自然资源局重新论证后报送。' },
  { id: 'd7', no: '市政办发〔2026〕155号', title: '关于做好元旦春节期间市场保供稳价工作的通知', from: '市商务局', level: '特急', secret: '内部', remain: 1 * H + 1800, status: '待批', summary: '重点监测粮油肉蛋菜等 28 类民生商品价格，发现异常波动 2 小时内上报。' }
]

const NAV = [
  { icon: Inbox, label: '待办公文', count: 5 },
  { icon: ClipboardCheck, label: '已办公文' },
  { icon: Send, label: '发文管理' },
  { icon: FileSignature, label: '收文登记' },
  { icon: Archive, label: '档案归档' },
  { icon: Users, label: '督查督办' }
]

const levelTone: Record<Doc['level'], Tone> = { 特急: 'destructive', 急件: 'warning', 平件: 'secondary' }
const statusTone: Record<Status, Tone> = { 待批: 'info', 已批: 'success', 退回: 'outline' }

function fmt(sec: number) {
  if (sec <= 0) return '已超期'
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d > 0 ? `${d}天 ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`
}

export default function GovApprovalHall() {
  const [docs, setDocs] = useState(INITIAL)
  const [activeId, setActiveId] = useState('d1')
  const [checked, setChecked] = useState<string[]>([])
  const [tab, setTab] = useState<Status | '全部'>('待批')
  const [q, setQ] = useState('')
  const [opinions, setOpinions] = useState<Record<string, string>>({})
  const review = useRef<HTMLElement>(null)
  const [nav, setNav] = useState(0)
  const [archive, setArchive] = useState(true)

  useEffect(() => {
    const id = setInterval(() => setDocs(ds => ds.map(d => (d.status === '待批' ? { ...d, remain: Math.max(0, d.remain - 1) } : d))), 1000)
    return () => clearInterval(id)
  }, [])

  const list = useMemo(() => docs
    .filter(d => tab === '全部' || d.status === tab)
    .filter(d => !q || d.title.includes(q) || d.no.includes(q) || d.from.includes(q))
    .sort((a, b) => a.remain - b.remain), [docs, tab, q])
  // 筛选隐藏当前件时收起批复入口，不自动改批第一条结果。
  const active = list.find(d => d.id === activeId)
  const opinion = opinions[activeId] ?? '同意。请按程序办理。'
  const setOpinion = (value: string) => setOpinions(prev => ({ ...prev, [activeId]: value }))
  const firstDue = list.find(d => d.status === '待批')
  const openDoc = (id: string) => {
    setActiveId(id)
    review.current?.focus({ preventScroll: true })
    review.current?.scrollIntoView({ block: active ? 'nearest' : 'start' })
  }
  const pending = docs.filter(d => d.status === '待批')
  const urgent = pending.filter(isUrgent).length

  const decide = (ids: string[], status: Status) => {
    setDocs(ds => ds.map(d => (d.status === '待批' && ids.includes(d.id) ? { ...d, status } : d)))
    setChecked([])
  }

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col bg-background text-foreground lg:flex-row">
      <aside className="sr-sidebar flex min-w-0 shrink-0 flex-col gap-1 bg-sidebar p-3 text-sidebar-foreground lg:w-52">
        <div className="flex items-center gap-2 px-2 pb-2 pt-1">
          <Landmark className="size-5 text-sidebar-primary" aria-hidden />
          <div>
            <div className="sr-h text-sm">协同办公平台</div>
            <div className="text-xs opacity-80">市人民政府办公厅</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="公文导航">
          {NAV.map((n, i) => (
            <button key={n.label} type="button" onClick={() => setNav(i)}
              className={cn('flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm',
                nav === i ? 'bg-sidebar-primary text-sidebar-primary-foreground' : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground')}>
              <n.icon className="size-4" aria-hidden />
              <span className="flex-1">{n.label}</span>
              {n.count && <span className="sr-num px-1.5 text-xs">{pending.length}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-sidebar-border px-2 pt-3 text-xs opacity-80 lg:block">
          当前用户：办公厅 · 秘书一处<br />政务热线 12345 转 8
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 lg:p-5">
        <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="sr-h text-xl">公文审批流转大厅</h1>
          <p className="sr-num text-sm text-muted-foreground">
            待批 {pending.length}　临期 {urgent}　今日已办 {docs.length - pending.length}
          </p>
        </header>

        <div className="grid items-start gap-4 xl:grid-cols-3">
          <section className="min-w-0 border border-border bg-card xl:col-span-2" aria-label="公文列表">
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
              {(['待批', '已批', '退回', '全部'] as const).map(t => (
                <button key={t} type="button" onClick={() => { setTab(t); setChecked([]) }} aria-pressed={tab === t}
                  className={cn('rounded-sm px-3 py-1 text-sm', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>{t}</button>
              ))}
              <div className="relative ml-auto w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={q} onChange={e => { setQ(e.target.value); setChecked([]) }} placeholder="文号 / 标题 / 来文单位" className="pl-8" aria-label="检索公文" />
              </div>
            </div>
            {checked.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted px-3 py-2 text-sm">
                已选 <span className="sr-num font-strong">{checked.length}</span> 件
                <Button size="sm" className="ml-auto" onClick={() => decide(checked, '已批')}><Stamp className="size-4" aria-hidden />一键批复同意</Button>
                <Button size="sm" variant="outline" onClick={() => setChecked([])}>取消</Button>
              </div>
            )}
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th scope="col" className="w-11"><span className="sr-only">选择</span></th>
                  <th scope="col" className="px-2 py-2 font-strong">公文标题 / 文号</th>
                  <th scope="col" className="hidden w-56 px-2 font-strong md:table-cell">来文单位</th>
                  <th scope="col" className="w-36 px-3 text-right font-strong sm:w-44">剩余时限 ↑</th>
                </tr>
              </thead>
              <tbody>
                {list.map(d => {
                  const current = d.id === active?.id
                  const hot = isUrgent(d)
                  return (
                    <tr key={d.id} onClick={() => openDoc(d.id)}
                      className={cn('cursor-pointer border-t border-border', current ? 'bg-primary/8' : 'hover:bg-muted')}>
                      <td onClick={e => e.stopPropagation()}
                        className={cn('border-l-4', current ? 'border-primary' : 'border-transparent')}>
                        {d.status === '待批' && (
                          <label className="flex min-h-touch cursor-pointer items-center justify-center">
                            <input type="checkbox" aria-label={`选择 ${d.no}`} className="size-5 accent-primary"
                              checked={checked.includes(d.id)}
                              onChange={e => setChecked(c => (e.target.checked ? [...c, d.id] : c.filter(x => x !== d.id)))} />
                          </label>
                        )}
                      </td>
                      <th scope="row" className="px-2 py-2 font-body">
                        <button type="button" aria-current={current || undefined} aria-controls="gov01-review"
                          onClick={e => { e.stopPropagation(); openDoc(d.id) }}
                          className={cn('block w-full text-left text-base underline-offset-2 hover:underline focus-visible:underline',
                            current && 'font-strong text-primary')}>
                          {d.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {current && <Badge>当前</Badge>}
                          <Badge tone={levelTone[d.level]} subtle>{d.level}</Badge>
                          <span className="sr-num text-muted-foreground">{d.no}</span>
                          <span className="text-muted-foreground md:hidden">{d.from}</span>
                        </div>
                      </th>
                      <td className="hidden px-2 text-muted-foreground md:table-cell">{d.from}</td>
                      <td className="whitespace-nowrap px-3 text-right">
                        {d.status === '待批' ? (
                          <>
                            <div className={cn('sr-num text-base', hot && 'font-strong text-destructive')}>{fmt(d.remain)}</div>
                            <div className={cn('mt-1 text-sm', hot ? 'text-destructive' : 'text-muted-foreground')}>
                              {hot && <AlertTriangle className="mr-1 inline size-4" aria-hidden />}
                              {hot && d.remain > 0 ? (d.id === firstDue?.id ? '最先到期' : '临期') : d.status}
                            </div>
                          </>
                        ) : <Badge tone={statusTone[d.status]} subtle>{d.status}</Badge>}
                      </td>
                    </tr>
                  )
                })}
                {list.length === 0 && <tr><td colSpan={4} className="px-3 py-10 text-center text-muted-foreground">没有符合条件的公文</td></tr>}
              </tbody>
            </table>
            <p className="border-t border-border px-3 py-2 text-sm text-muted-foreground">按办理时限排序 · 不足 4 小时标红</p>
          </section>

          <section ref={review} id="gov01-review" tabIndex={-1} aria-label="公文阅批"
            className="min-w-0 scroll-mt-40 border border-border bg-card">
            {!active ? (
              <p className="p-5 text-muted-foreground" role="status">
                {list.length ? '请选择列表中的公文，核对后再批复。' : '当前没有可阅批的公文。'}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted px-4 py-3">
                  <span className="font-strong text-primary">当前阅批 · {active.no}</span>
                  {active.status === '待批' ? (
                    <span className={cn('sr-num whitespace-nowrap font-strong', isUrgent(active) && 'text-destructive')}>
                      {isUrgent(active) && <AlertTriangle className="mr-1 inline size-4" aria-hidden />}
                      {active.remain > 0 && (isUrgent(active) ? '临期 · 剩余 ' : '剩余 ')}{fmt(active.remain)}
                    </span>
                  ) : <Badge tone={statusTone[active.status]} subtle>{active.status}</Badge>}
                </div>
                <div className="space-y-3 px-4 py-4">
                  <div className="flex flex-wrap justify-between gap-1 text-sm text-muted-foreground">
                    <span>市人民政府办公厅文件</span>
                    <span>密级：{active.secret} · {active.level}</span>
                  </div>
                  <h2 className="sr-h text-lg">{active.title}</h2>
                  <p className="text-sm text-muted-foreground">来文单位：{active.from}</p>
                  <p>各区人民政府，市政府各部门：</p>
                  <p className="indent-8 leading-relaxed">{active.summary}</p>
                  <div className="border-t border-border pt-3">
                    <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground"><FileText className="size-3.5" aria-hidden />领导批示意见</div>
                    {active.status === '待批' ? (
                      <>
                        <Textarea rows={3} value={opinion} onChange={e => setOpinion(e.target.value)} aria-label="批示意见" />
                        <div className="mt-2 flex flex-wrap gap-2">
                          {['同意。请按程序办理。', '请分管副市长阅示。', '请会同财政局研究后报。'].map(t => (
                            <button key={t} type="button" onClick={() => setOpinion(t)} className="rounded-sm border border-border px-2 py-0.5 text-xs hover:bg-muted">{t}</button>
                          ))}
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button onClick={() => decide([active.id], '已批')}><CheckCircle2 className="size-4" aria-hidden />批复同意</Button>
                          <Button variant="outline" onClick={() => decide([active.id], '退回')}><Undo2 className="size-4" aria-hidden />退回重办</Button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2 text-sm wrap-anywhere">
                        <span>{active.status === '已批' ? opinion : '已退回承办单位重新论证。'}</span>
                        <Badge tone={statusTone[active.status]} subtle>{active.status}</Badge>
                      </div>
                    )}
                  </div>
                  <Checkbox label="办结后自动归档至 2026 年度永久卷" checked={archive} onChange={setArchive} />
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
