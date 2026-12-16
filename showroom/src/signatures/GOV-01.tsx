import { useEffect, useMemo, useState } from 'react'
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
  const [opinion, setOpinion] = useState('同意。请按程序办理。')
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
  const active = docs.find(d => d.id === activeId) ?? docs[0]
  const pending = docs.filter(d => d.status === '待批')
  const urgent = pending.filter(d => d.remain < 4 * H).length

  const decide = (ids: string[], status: Status) => {
    setDocs(ds => ds.map(d => (ids.includes(d.id) ? { ...d, status } : d)))
    setChecked([])
  }

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col bg-background text-foreground lg:flex-row">
      <aside className="sr-sidebar flex shrink-0 flex-col gap-1 bg-sidebar p-3 text-sidebar-foreground lg:w-60">
        <div className="flex items-center gap-2 px-2 pb-3 pt-1">
          <Landmark className="size-5 text-sidebar-primary" aria-hidden />
          <div>
            <div className="sr-h text-sm">协同办公平台</div>
            <div className="text-xs opacity-70">市人民政府办公厅</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="公文导航">
          {NAV.map((n, i) => (
            <button key={n.label} type="button" onClick={() => setNav(i)}
              className={cn('flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm',
                nav === i ? 'bg-sidebar-primary text-sidebar-primary-foreground' : 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground')}>
              <n.icon className="size-4" aria-hidden />
              <span className="flex-1">{n.label}</span>
              {n.count && <span className="sr-num rounded-sm bg-destructive px-1.5 text-xs text-destructive-foreground">{pending.length}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-sidebar-border px-2 pt-3 text-xs opacity-80 lg:block">
          当前用户：办公厅 · 秘书一处<br />政务热线 12345 转 8
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 lg:p-5">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
          <div>
            <h1 className="sr-h text-xl">公文审批流转大厅</h1>
            <p className="text-sm text-muted-foreground">按办理时限排序 · 时限不足 4 小时自动标红</p>
          </div>
          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-border bg-border text-center">
            {[['待批', pending.length, ''], ['临期', urgent, 'text-destructive'], ['今日已办', docs.filter(d => d.status !== '待批').length, '']].map(([l, v, c]) => (
              <div key={l as string} className="bg-card px-4 py-1.5">
                <div className={cn('sr-num text-lg font-strong', c as string)}>{v}</div>
                <div className="text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
        </header>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_440px]">
          <section className="min-w-0 rounded-md border border-border bg-card">
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
              {(['待批', '已批', '退回', '全部'] as const).map(t => (
                <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t}
                  className={cn('rounded-sm px-3 py-1 text-sm', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>{t}</button>
              ))}
              <div className="relative ml-auto w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={q} onChange={e => setQ(e.target.value)} placeholder="文号 / 标题 / 来文单位" className="pl-8" aria-label="检索公文" />
              </div>
            </div>
            {checked.length > 0 && (
              <div className="flex items-center gap-2 border-b border-border bg-muted px-3 py-2 text-sm">
                已选 <span className="sr-num font-strong">{checked.length}</span> 件
                <Button size="sm" className="ml-auto" onClick={() => decide(checked, '已批')}><Stamp className="size-4" aria-hidden />一键批复同意</Button>
                <Button size="sm" variant="outline" onClick={() => setChecked([])}>取消</Button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-muted text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="w-10 px-3 py-2"><span className="sr-only">选择</span></th>
                    <th className="px-2 py-2 font-strong">文号</th>
                    <th className="px-2 py-2 font-strong">标题</th>
                    <th className="px-2 py-2 font-strong">来文单位</th>
                    <th className="px-2 py-2 font-strong">缓急</th>
                    <th className="px-2 py-2 text-right font-strong">剩余时限</th>
                    <th className="px-2 py-2 font-strong">状态</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(d => {
                    const hot = d.status === '待批' && d.remain < 4 * H
                    return (
                      <tr key={d.id} onClick={() => setActiveId(d.id)}
                        className={cn('cursor-pointer border-t border-border', d.id === active.id ? 'bg-primary/8' : 'hover:bg-muted')}>
                        <td className="px-3 py-1.5" onClick={e => e.stopPropagation()}>
                          {d.status === '待批' && (
                            <input type="checkbox" aria-label={`选择 ${d.no}`} className="size-4 accent-primary"
                              checked={checked.includes(d.id)}
                              onChange={e => setChecked(c => (e.target.checked ? [...c, d.id] : c.filter(x => x !== d.id)))} />
                          )}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 sr-num text-xs">{d.no}</td>
                        <td className="px-2 py-1.5">{d.title}</td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-muted-foreground">{d.from}</td>
                        <td className="px-2 py-1.5"><Badge tone={levelTone[d.level]} subtle>{d.level}</Badge></td>
                        <td className={cn('whitespace-nowrap px-2 py-1.5 text-right sr-num', hot && 'font-strong text-destructive')}>
                          {d.status === '待批' ? <>{hot && <AlertTriangle className="mr-1 inline size-3.5" aria-hidden />}{fmt(d.remain)}</> : '—'}
                        </td>
                        <td className="px-2 py-1.5"><Badge tone={statusTone[d.status]} subtle>{d.status}</Badge></td>
                      </tr>
                    )
                  })}
                  {list.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">没有符合条件的公文</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-md border border-border bg-card" aria-label="公文阅批">
            <div className="border-b-2 border-destructive px-6 pb-3 pt-6 text-center">
              <div className="sr-h text-2xl tracking-widest text-destructive">市人民政府办公厅文件</div>
              <div className="mt-3 flex justify-between text-xs text-muted-foreground">
                <span>密级：{active.secret}</span><span className="sr-num">{active.no}</span><span>{active.level}</span>
              </div>
            </div>
            <div className="space-y-3 px-6 py-4">
              <h2 className="sr-h text-center text-base">{active.title}</h2>
              <p className="text-sm text-muted-foreground">各区人民政府，市政府各部门：</p>
              <p className="indent-8 text-sm leading-relaxed">{active.summary}</p>
              <p className="text-right text-xs text-muted-foreground">来文单位：{active.from}</p>
              <div className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground"><FileText className="size-3.5" aria-hidden />领导批示意见</div>
                {active.status === '待批' ? (
                  <>
                    <Textarea rows={3} value={opinion} onChange={e => setOpinion(e.target.value)} aria-label="批示意见" />
                    <div className="mt-2 flex flex-wrap gap-2">
                      {['同意。请按程序办理。', '请分管副市长阅示。', '请会同财政局研究后报。'].map(t => (
                        <button key={t} type="button" onClick={() => setOpinion(t)} className="rounded-sm border border-border px-2 py-0.5 text-xs hover:bg-muted">{t}</button>
                      ))}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button onClick={() => decide([active.id], '已批')}><CheckCircle2 className="size-4" aria-hidden />批复同意</Button>
                      <Button variant="outline" onClick={() => decide([active.id], '退回')}><Undo2 className="size-4" aria-hidden />退回重办</Button>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between text-sm">
                    <span>{active.status === '已批' ? opinion : '已退回承办单位重新论证。'}</span>
                    <Badge tone={statusTone[active.status]} subtle>{active.status}</Badge>
                  </div>
                )}
              </div>
              <Checkbox label="办结后自动归档至 2026 年度永久卷" checked={archive} onChange={setArchive} />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
