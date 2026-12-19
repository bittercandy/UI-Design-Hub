import { useState, type FormEvent, type MouseEvent } from 'react'
import { ArrowRight, ArrowUpRight, Check, MapPin, Ticket, Zap } from 'lucide-react'
import { Input } from '../components/ui/form'
import { cn } from '../lib/cn'

const DAYS = {
  'DAY 01': [
    ['09:00', '开门 · 领取工牌与贴纸', '大厅'],
    ['10:00', '主题演讲：丑陋但有效的界面', '主舞台'],
    ['11:30', '组队速配 · 90 秒自我介绍', 'B 厅'],
    ['13:00', '开始 HACK · 48 小时倒计时', '全场'],
    ['22:00', '深夜披萨与 Demo 预演', '露台']
  ],
  'DAY 02': [
    ['09:30', '导师巡场 · 设计 / 工程 / 商业', '全场'],
    ['14:00', '工作坊：用 CSS 打破网格', 'C 厅'],
    ['20:00', '音乐与焊台之夜', '地下室']
  ],
  'DAY 03': [
    ['13:00', '停止提交 · 键盘离手', '全场'],
    ['14:00', '三分钟 Demo 路演', '主舞台'],
    ['18:00', '颁奖 & 解散', '主舞台']
  ]
} as const
type Day = keyof typeof DAYS

const TIERS = [
  { id: 'student', name: '学生', price: 0, perks: ['48h 场地与餐饮', '纪念 T 恤'] },
  { id: 'indie', name: '独立开发者', price: 199, perks: ['全部学生权益', '导师 1v1 预约', '赞助商云额度'] },
  { id: 'team', name: '团队 ×4', price: 599, perks: ['全部独立权益', '团队专属工位', 'Demo 优先排期'] }
] as const

// 位移只作用于内层，保持命中区域固定。触屏隐式捕获时也校验释放位置。
function checkRelease(e: MouseEvent<HTMLElement>) {
  if (e.detail === 0) return // 键盘与辅助技术激活
  const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect()
  if (e.clientX < left || e.clientX >= right || e.clientY < top || e.clientY >= bottom) {
    e.preventDefault()
    e.stopPropagation()
  }
}

const press = 'pointer-events-none border-2 border-foreground shadow-sm motion-safe:transition-transform motion-safe:ease-out motion-safe:group-active:translate-x-1 motion-safe:group-active:translate-y-1 group-active:shadow-none'
const pressTiming = { transitionDuration: 'var(--base-duration-press)' }

export default function BrutalHackathonPoster() {
  const [day, setDay] = useState<Day>('DAY 01')
  const [tier, setTier] = useState<(typeof TIERS)[number]['id']>('indie')
  const [name, setName] = useState('')
  const [mail, setMail] = useState('')
  const [ticket, setTicket] = useState<{ number: string; name: string } | null>(null)
  const chosen = TIERS.find(t => t.id === tier)!
  const valid = name.trim().length > 0 && /.+@.+\..+/.test(mail)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const number = `MBS-${String(1000 + name.length * 137 + mail.length * 29).padStart(4, '0')}`
    setTicket({ number, name: chosen.name })
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground px-4 py-3 text-sm font-strong sm:text-base lg:px-10">
        <span className="flex items-center gap-2"><Zap className="size-5" aria-hidden />独立设计黑客松 · 第 07 届</span>
        <span className="flex items-center gap-1"><MapPin className="size-4" aria-hidden />旧纺织厂 · 3 号仓</span>
      </header>

      <section className="grid border-b-2 border-foreground lg:grid-cols-12">
        <h1 className="sr-h flex min-w-0 flex-col justify-center px-5 py-5 text-7xl leading-none tracking-tighter uppercase sm:text-8xl lg:col-span-7 lg:border-r-2 lg:border-foreground lg:p-10 xl:text-9xl">
          <span className="self-start">Make /</span>
          <span className="-rotate-3 self-center bg-foreground px-3 text-background">Break /</span>
          <span className="self-end">Ship.</span>
        </h1>
        <div className="flex min-w-0 flex-col justify-center gap-4 px-5 pb-6 sm:gap-6 lg:col-span-5 lg:p-10">
          <p className="sr-h text-3xl leading-tight sm:text-4xl lg:text-3xl xl:text-4xl">48 小时黑客松</p>
          <p className="max-w-md text-base leading-relaxed lg:text-lg">
            没有圆角，没有渐变，没有借口。把你一直想做却不敢做的那个怪东西，做出来，然后展示给所有人看。
          </p>
          <a href="#cre09-reg" onClickCapture={checkRelease} className="group block touch-manipulation lg:mt-6">
            <span style={pressTiming} className={cn(press, 'flex items-center justify-between bg-brand px-5 py-3 text-2xl font-strong text-brand-foreground group-hover:underline lg:py-4 lg:text-3xl')}>
              报名 <span className="font-heading">→</span>
            </span>
          </a>
        </div>
        <dl className="grid grid-cols-4 divide-x-2 divide-foreground border-t-2 border-foreground lg:col-span-12">
          {[['03.06', '开幕'], ['48H', '连续开发'], ['320', '参赛席位'], ['¥80K', '奖金池']].map(([v, l]) => (
            <div key={l} className="flex flex-col-reverse items-center justify-center gap-1 py-3 sm:flex-row-reverse sm:gap-3">
              <dt className="text-sm">{l}</dt>
              <dd className="sr-num text-lg font-strong">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-b-2 border-foreground p-4 lg:p-10" aria-label="议程">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="sr-h text-2xl">议程</h2>
          <div className="flex" role="tablist" aria-label="活动日程">
            {(Object.keys(DAYS) as Day[]).map(d => (
              <button key={d} type="button" role="tab" aria-selected={day === d} onClick={() => setDay(d)}
                className={cn('-ml-0.5 min-h-touch border-2 border-foreground px-3 py-2 text-sm font-strong first:ml-0 focus-visible:z-10 sm:px-4',
                  day === d ? 'bg-foreground text-background' : 'bg-background hover:bg-muted')}>{d}</button>
            ))}
          </div>
        </div>
        <ol className="border-y-2 border-foreground">
          {DAYS[day].map(([t, title, room]) => (
            <li key={t} className="flex items-center gap-3 border-b border-foreground py-3 last:border-b-0 sm:gap-6">
              <span className="sr-num shrink-0 text-base font-strong">{t}</span>
              <span className="flex-1 text-base">{title}</span>
              <span className="text-sm">{room}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="cre09-reg" tabIndex={-1} className="grid scroll-mt-32 items-start gap-6 p-5 pb-10 lg:grid-cols-5 lg:p-10" aria-label="票务与报名">
        <div className="min-w-0 lg:col-span-3">
          <h2 className="sr-h mb-4 text-2xl">选票</h2>
          <div className="grid gap-3 sm:grid-cols-3 sm:gap-4" role="group" aria-label="票档">
            {TIERS.map(t => (
              <button key={t.id} type="button" onClickCapture={checkRelease} onClick={() => setTier(t.id)}
                aria-pressed={tier === t.id} className="group min-w-0 touch-manipulation text-left">
                <span style={pressTiming} className={cn(press, 'flex h-full flex-col gap-2 p-3 sm:gap-4',
                  tier === t.id ? 'bg-foreground text-background' : 'bg-card text-card-foreground group-hover:bg-muted')}>
                  <span className="flex items-center gap-2 sm:flex-wrap">
                    <span className="flex-1 text-base font-strong">{t.name}</span>
                    <Check className={cn('size-5 shrink-0', tier !== t.id && 'invisible')} aria-hidden />
                    <span className="sr-num text-xl font-strong sm:w-full sm:text-2xl">{t.price === 0 ? '免费' : `¥${t.price}`}</span>
                  </span>
                  <span className="flex flex-wrap gap-x-2 gap-y-1 text-sm sm:flex-col">
                    {t.perks.map(p => <span key={p} className="flex items-center gap-1"><ArrowRight className="size-3.5 shrink-0" aria-hidden />{p}</span>)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="sr-card min-w-0 rounded-none border-2 border-foreground p-4 wrap-anywhere lg:col-span-2">
          {ticket ? (
            <div className="flex h-full flex-col">
              <Ticket className="size-10" aria-hidden />
              <h3 className="sr-h mt-3 text-3xl uppercase">你进来了。</h3>
              <p className="mt-2 text-base">{name}，你的 {ticket.name} 票已锁定，确认邮件已发往 {mail}。</p>
              <div className="mt-auto border-2 border-dashed border-foreground p-4 text-center">
                <div className="text-xs font-strong uppercase">Ticket No.</div>
                <div className="sr-num text-2xl font-strong">{ticket.number}</div>
              </div>
              <button type="button" onClick={() => setTicket(null)} className="mt-3 text-sm font-strong underline">再报一张</button>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-3">
              <h3 className="sr-h text-2xl">报名</h3>
              <label className="text-base font-strong">名字<Input value={name} onChange={e => setName(e.target.value)} className="mt-1 rounded-none border-2 border-foreground" placeholder="怎么称呼你" /></label>
              <label className="text-base font-strong">邮箱<Input type="email" value={mail} onChange={e => setMail(e.target.value)} className="mt-1 rounded-none border-2 border-foreground" placeholder="you@studio.dev" /></label>
              <div className="flex items-center justify-between border-t-2 border-foreground pt-4">
                <span className="text-sm font-strong uppercase">{chosen.name}</span>
                <span className="sr-num text-2xl font-strong">{chosen.price === 0 ? '免费' : `¥${chosen.price}`}</span>
              </div>
              <button type="submit" disabled={!valid} onClickCapture={checkRelease}
                className="group touch-manipulation disabled:cursor-not-allowed disabled:opacity-40">
                <span style={pressTiming} className={cn(press, 'flex items-center justify-center gap-2 bg-foreground py-3 text-lg font-strong text-background')}>
                  锁定我的位置<ArrowUpRight className="size-5" aria-hidden />
                </span>
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
