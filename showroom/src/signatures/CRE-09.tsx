import { useState, type FormEvent } from 'react'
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

export default function BrutalHackathonPoster() {
  const [day, setDay] = useState<Day>('DAY 01')
  const [tier, setTier] = useState<(typeof TIERS)[number]['id']>('indie')
  const [name, setName] = useState('')
  const [mail, setMail] = useState('')
  const [ticket, setTicket] = useState<string | null>(null)
  const chosen = TIERS.find(t => t.id === tier)!
  const valid = name.trim().length > 0 && /.+@.+\..+/.test(mail)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    setTicket(`MBS-${String(1000 + name.length * 137 + mail.length * 29).padStart(4, '0')}`)
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <header className="flex items-center justify-between border-b-2 border-foreground px-4 py-3 lg:px-8">
        <span className="sr-h text-lg uppercase">Make/Break/Ship</span>
        <span className="hidden items-center gap-2 text-sm font-strong uppercase sm:flex"><MapPin className="size-4" aria-hidden />旧纺织厂 · 3 号仓</span>
        <a href="#cre09-reg" className="sr-btn bg-brand px-4 py-1.5 text-sm font-strong uppercase text-brand-foreground">报名 →</a>
      </header>

      <section className="grid border-b-2 border-foreground lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="border-b-2 border-foreground p-4 lg:border-b-0 lg:border-r-2 lg:p-8">
          <div className="mb-4 inline-flex items-center gap-2 border-2 border-foreground bg-warning px-3 py-1 text-sm font-strong uppercase text-warning-foreground">
            <Zap className="size-4" aria-hidden />独立设计黑客松 · 第 07 届
          </div>
          <h1 className="sr-h text-6xl uppercase leading-none sm:text-8xl xl:text-9xl">
            Make<br /><span className="bg-foreground px-2 text-background">Break</span><br />Ship.
          </h1>
          <p className="mt-6 max-w-xl text-lg font-strong">48 小时。没有圆角，没有渐变，没有借口。把你一直想做却不敢做的那个怪东西，做出来，然后展示给所有人看。</p>
        </div>
        <div className="grid grid-cols-2">
          {[['03.06', '开幕'], ['48H', '连续开发'], ['320', '参赛席位'], ['¥80K', '奖金池']].map(([v, l], i) => (
            <div key={l} className={cn('flex flex-col justify-end border-foreground p-4 lg:p-6', i % 2 === 0 && 'border-r-2', i < 2 && 'border-b-2', i === 3 && 'bg-brand text-brand-foreground')}>
              <span className="sr-num text-4xl font-strong sm:text-5xl">{v}</span>
              <span className="text-sm font-strong uppercase">{l}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="border-b-2 border-foreground p-4 lg:p-8" aria-label="议程">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2 className="sr-h text-4xl uppercase">议程</h2>
          <div className="flex" role="tablist">
            {(Object.keys(DAYS) as Day[]).map(d => (
              <button key={d} type="button" role="tab" aria-selected={day === d} onClick={() => setDay(d)}
                className={cn('-ml-0.5 border-2 border-foreground px-4 py-2 text-sm font-strong first:ml-0', day === d ? 'bg-foreground text-background' : 'bg-background hover:bg-warning hover:text-warning-foreground')}>{d}</button>
            ))}
          </div>
        </div>
        <ol className="border-2 border-foreground">
          {DAYS[day].map(([t, title, room]) => (
            <li key={t} className="group grid grid-cols-[80px_minmax(0,1fr)] items-center border-b-2 border-foreground last:border-b-0 hover:bg-foreground hover:text-background sm:grid-cols-[120px_minmax(0,1fr)_140px]">
              <span className="sr-num border-r-2 border-foreground p-3 text-xl font-strong group-hover:border-background">{t}</span>
              <span className="p-3 text-base font-strong sm:text-lg">{title}</span>
              <span className="hidden p-3 text-right text-sm uppercase sm:block">{room}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="cre09-reg" className="grid gap-6 p-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:p-8" aria-label="票务与报名">
        <div>
          <h2 className="sr-h mb-6 text-4xl uppercase">选票</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {TIERS.map(t => (
              <button key={t.id} type="button" onClick={() => setTier(t.id)} aria-pressed={tier === t.id}
                className={cn('sr-card flex flex-col rounded-none border-2 border-foreground p-4 text-left', tier === t.id ? 'bg-warning text-warning-foreground' : 'bg-card')}>
                <span className="flex items-center justify-between text-sm font-strong uppercase">{t.name}{tier === t.id && <Check className="size-5" aria-hidden />}</span>
                <span className="sr-num my-3 text-4xl font-strong">{t.price === 0 ? '免费' : `¥${t.price}`}</span>
                <ul className="mt-auto space-y-1 text-sm">{t.perks.map(p => <li key={p} className="flex gap-1"><ArrowRight className="mt-0.5 size-3.5 shrink-0" aria-hidden />{p}</li>)}</ul>
              </button>
            ))}
          </div>
        </div>
        <div className="sr-card rounded-none border-2 border-foreground p-5">
          {ticket ? (
            <div className="flex h-full flex-col">
              <Ticket className="size-10" aria-hidden />
              <h3 className="sr-h mt-3 text-3xl uppercase">你进来了。</h3>
              <p className="mt-2 text-base">{name}，你的 {chosen.name} 票已锁定，确认邮件已发往 {mail}。</p>
              <div className="mt-auto border-2 border-dashed border-foreground p-4 text-center">
                <div className="text-xs font-strong uppercase">Ticket No.</div>
                <div className="sr-num text-4xl font-strong">{ticket}</div>
              </div>
              <button type="button" onClick={() => setTicket(null)} className="mt-3 text-sm font-strong underline">再报一张</button>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-4">
              <h3 className="sr-h text-3xl uppercase">报名</h3>
              <label className="text-sm font-strong uppercase">名字<Input value={name} onChange={e => setName(e.target.value)} className="mt-1 rounded-none border-2 border-foreground" placeholder="怎么称呼你" /></label>
              <label className="text-sm font-strong uppercase">邮箱<Input type="email" value={mail} onChange={e => setMail(e.target.value)} className="mt-1 rounded-none border-2 border-foreground" placeholder="you@studio.dev" /></label>
              <div className="flex items-center justify-between border-t-2 border-foreground pt-4">
                <span className="text-sm font-strong uppercase">{chosen.name}</span>
                <span className="sr-num text-2xl font-strong">{chosen.price === 0 ? '免费' : `¥${chosen.price}`}</span>
              </div>
              <button type="submit" disabled={!valid}
                className="sr-btn flex items-center justify-center gap-2 rounded-none bg-foreground py-3 text-lg font-strong uppercase text-background disabled:opacity-40">
                锁定我的位置<ArrowUpRight className="size-5" aria-hidden />
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
