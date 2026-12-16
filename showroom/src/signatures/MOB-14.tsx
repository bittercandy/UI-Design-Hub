import { useState } from 'react'
import {
  Baby, Bell, Building2, Car, ChevronRight, FileBadge, HeartPulse, Home, House, IdCard, LayoutGrid,
  Megaphone, MessageSquare, PiggyBank, Plane, Search, ShieldCheck, User, X
} from 'lucide-react'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { cn } from '../lib/cn'

const SERVICES = [
  { icon: HeartPulse, label: '医保', tip: '医保账户余额 3,286.40 元，本年度门诊已报销 1,204 元。' },
  { icon: PiggyBank, label: '公积金', tip: '公积金账户余额 48,920.15 元，可申请提取用于租房。' },
  { icon: ShieldCheck, label: '社保', tip: '社保已连续缴纳 96 个月，可查询个人权益记录。' },
  { icon: IdCard, label: '身份证', tip: '身份证有效期至 2031-06-18，支持线上换领预约。' },
  { icon: House, label: '不动产', tip: '可查询名下不动产登记信息与抵押状态。' },
  { icon: Plane, label: '出入境', tip: '港澳通行证续签可全程网办，3 个工作日寄达。' },
  { icon: Car, label: '车驾管', tip: '驾驶证记分 0 分，下次审验日期 2027-03-01。' },
  { icon: Baby, label: '生育', tip: '生育津贴申领、出生一件事联办。' }
]

const CASES = [
  { id: 'c1', title: '公积金租房提取', no: 'GJJ2026121500318', step: 2, steps: ['已提交', '审核中', '待放款', '已办结'], time: '今天 09:24' },
  { id: 'c2', title: '居住证签注', no: 'JZZ2026121100542', step: 3, steps: ['已提交', '审核中', '制证中', '已办结'], time: '12月11日' }
]

const TABS = [
  { id: 'home', icon: Home, label: '首页' },
  { id: 'all', icon: LayoutGrid, label: '办事' },
  { id: 'msg', icon: MessageSquare, label: '消息' },
  { id: 'me', icon: User, label: '我的' }
] as const
type Tab = (typeof TABS)[number]['id']

export default function CivicMobileHall() {
  const [tab, setTab] = useState<Tab>('home')
  const [sheet, setSheet] = useState<(typeof SERVICES)[number] | null>(null)
  const [open, setOpen] = useState<string | null>('c1')
  const [read, setRead] = useState(false)

  return (
    <div className="mx-auto flex w-full max-w-[1680px] justify-center bg-muted px-2 py-6 text-foreground sm:px-4 sm:py-10">
      <div className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-xl border border-border bg-background sm:shadow-lg">
        <div className="flex items-center justify-between bg-primary px-5 pb-1 pt-2 text-xs text-primary-foreground" aria-hidden>
          <span className="sr-num">9:41</span><span>5G · 86%</span>
        </div>
        <header className="bg-primary px-5 pb-6 pt-3 text-primary-foreground">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm opacity-80">下午好</div>
              <div className="sr-h text-xl">一网通办 · 云州</div>
            </div>
            <button type="button" aria-label="通知" onClick={() => { setTab('msg'); setRead(true) }} className="relative min-h-touch min-w-touch rounded-full p-2">
              <Bell className="mx-auto size-5" aria-hidden />
              {!read && <span className="absolute right-2 top-2 size-2 rounded-full bg-destructive" />}
            </button>
          </div>
          <label className="mt-4 flex min-h-touch items-center gap-2 rounded-full bg-background px-4 text-sm text-muted-foreground">
            <Search className="size-4" aria-hidden />
            <input className="w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground" placeholder="搜索事项，如“公积金提取”" aria-label="搜索事项" />
          </label>
        </header>

        <main className="-mt-3 flex-1 space-y-4 overflow-y-auto rounded-t-xl bg-background px-4 pb-24 pt-4">
          {(tab === 'home' || tab === 'all') && (
            <>
              <div className="flex items-center gap-2 rounded-lg bg-info/10 px-3 py-2 text-sm text-info">
                <Megaphone className="size-4 shrink-0" aria-hidden /><span className="truncate">元旦假期政务服务大厅 1 月 1 日暂停对外办公</span>
              </div>
              <section className="sr-card p-4" aria-label="服务宫格">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="sr-h text-base">{tab === 'home' ? '高频服务' : '全部服务'}</h2>
                  {tab === 'home' && <button type="button" onClick={() => setTab('all')} className="flex items-center text-sm text-primary">全部<ChevronRight className="size-4" aria-hidden /></button>}
                </div>
                <div className="grid grid-cols-4 gap-y-4">
                  {(tab === 'home' ? SERVICES : [...SERVICES, { icon: Building2, label: '企业开办', tip: '企业开办一日办结，免费刻制公章。' }, { icon: FileBadge, label: '证明开具', tip: '无犯罪记录证明可在线开具。' }]).map(s => (
                    <button key={s.label} type="button" onClick={() => setSheet(s)} className="flex min-h-touch flex-col items-center gap-1.5">
                      <span className="grid size-12 place-items-center rounded-lg bg-primary/10 text-primary"><s.icon className="size-6" aria-hidden /></span>
                      <span className="text-xs">{s.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {(tab === 'home' || tab === 'me') && (
            <section aria-label="我的办件">
              <h2 className="sr-h mb-2 px-1 text-base">我的办件</h2>
              <div className="space-y-3">
                {CASES.map(c => (
                  <div key={c.id} className="sr-card">
                    <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} className="flex w-full items-center gap-3 p-4 text-left">
                      <div className="min-w-0 flex-1">
                        <div className="font-strong">{c.title}</div>
                        <div className="sr-num truncate text-xs text-muted-foreground">{c.no}</div>
                      </div>
                      <Badge tone={c.step === c.steps.length - 1 ? 'success' : 'info'} subtle>{c.steps[c.step]}</Badge>
                      <ChevronRight className={cn('size-4 text-muted-foreground transition-transform', open === c.id && 'rotate-90')} aria-hidden />
                    </button>
                    {open === c.id && (
                      <ol className="flex px-4 pb-4">
                        {c.steps.map((st, i) => (
                          <li key={st} className="flex flex-1 flex-col items-center gap-1.5 text-center">
                            <div className="flex w-full items-center">
                              <span className={cn('h-0.5 flex-1', i === 0 ? 'bg-transparent' : i <= c.step ? 'bg-primary' : 'bg-border')} />
                              <span className={cn('size-3 shrink-0 rounded-full', i <= c.step ? 'bg-primary' : 'bg-border')} />
                              <span className={cn('h-0.5 flex-1', i === c.steps.length - 1 ? 'bg-transparent' : i < c.step ? 'bg-primary' : 'bg-border')} />
                            </div>
                            <span className={cn('text-xs', i === c.step ? 'font-strong text-primary' : 'text-muted-foreground')}>{st}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === 'msg' && (
            <section className="space-y-3" aria-label="消息">
              {[['办件进度', '您的“公积金租房提取”已进入审核环节。', '09:31'], ['政策速递', '2027 年度城乡居民医保开始缴费，截止 12 月 31 日。', '昨天']].map(([t, b, time]) => (
                <div key={t} className="sr-card p-4">
                  <div className="flex justify-between text-sm"><span className="font-strong">{t}</span><span className="text-xs text-muted-foreground">{time}</span></div>
                  <p className="mt-1 text-sm text-muted-foreground">{b}</p>
                </div>
              ))}
            </section>
          )}

          {tab === 'me' && (
            <section className="sr-card flex items-center gap-3 p-4">
              <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground"><User className="size-6" aria-hidden /></span>
              <div><div className="font-strong">林小满</div><div className="text-xs text-muted-foreground">已实名 · 云州政务服务网</div></div>
            </section>
          )}
        </main>

        <nav className="absolute inset-x-0 bottom-0 grid grid-cols-4 border-t border-border bg-card" aria-label="底部导航">
          {TABS.map(t => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}
              className={cn('flex min-h-touch flex-col items-center justify-center gap-0.5 py-2 text-xs', tab === t.id ? 'text-primary' : 'text-muted-foreground')}>
              <t.icon className="size-5" aria-hidden />{t.label}
            </button>
          ))}
        </nav>

        {sheet && (
          <div className="absolute inset-0 flex items-end bg-overlay" onClick={() => setSheet(null)}>
            <div role="dialog" aria-modal="true" aria-label={sheet.label} onClick={e => e.stopPropagation()} className="w-full rounded-t-xl bg-card p-5">
              <div className="mb-3 flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-lg bg-primary/10 text-primary"><sheet.icon className="size-6" aria-hidden /></span>
                <h3 className="sr-h flex-1 text-lg">{sheet.label}服务</h3>
                <button type="button" aria-label="关闭" onClick={() => setSheet(null)} className="min-h-touch min-w-touch text-muted-foreground"><X className="mx-auto size-5" aria-hidden /></button>
              </div>
              <p className="mb-5 text-sm text-muted-foreground">{sheet.tip}</p>
              <Button size="lg" className="w-full" onClick={() => setSheet(null)}>立即办理</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
