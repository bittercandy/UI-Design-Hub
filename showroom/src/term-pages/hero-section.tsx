import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Check, CirclePlay, Clock, MessageSquareText, Mic, Star, Timer, Users } from 'lucide-react'
import { cn } from '../lib/cn'

// 首屏区域 · Hero Section —— 「Relay」异步会议 SaaS：一句主张 + 一段副文案 + 唯一主 CTA，3 秒讲清价值
const HEADLINES = [
  { h: '把会议变成 5 分钟的语音便签', s: 'Relay 让团队用异步语音代替一半的例会。每个人在自己的时间回复，AI 自动整理决议与待办。' },
  { h: '每周夺回 6 小时专注时间', s: '取消不必要的同步会议。Relay 把讨论变成可回放、可检索、可 @ 的语音串。' },
  { h: '跨时区团队的默认沟通方式', s: '旧金山的提问，上海的回复，柏林的拍板 —— 没有人需要在凌晨开会。' }
]
const LAYOUTS = { 居中: 'center', 左文右图: 'split' } as const
type LayoutId = keyof typeof LAYOUTS
const FEATS = [
  { icon: Clock, t: '会议减少 47%', d: '平均每位成员每周少开 4.2 场会' },
  { icon: MessageSquareText, t: '决议可检索', d: '任何一句话都能被搜索与引用' },
  { icon: Users, t: '跨时区友好', d: '回复延迟中位数 2.1 小时' }
]
const LOGOS = ['Northwind', 'Halcyon', 'Kitebase', 'Orbital', 'Pinecone']

function ProductShot() {
  return (
    <div className="sr-card overflow-hidden p-0 text-left shadow-xl">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3"><MessageSquareText className="size-4 text-primary" aria-hidden /><span className="text-sm font-strong">#设计评审 · 语音串</span><span className="ml-auto text-xs text-muted-foreground">6 条回复</span></div>
      {[['林岚', '首页改版我录了 2 分钟说明，主要是导航收拢…', '2:04', 'bg-chart-1'], ['Marco', '同意收拢，但移动端的入口需要保留搜索。', '0:48', 'bg-chart-3'], ['周一', '那就按 B 方案，周五前出高保真。', '0:31', 'bg-chart-4']].map(([n, t, d, tone]) => (
        <div key={n} className="flex gap-3 border-b border-border px-4 py-3 last:border-b-0">
          <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-strong text-primary-foreground', tone)}>{n.slice(0, 1)}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm"><span className="font-strong">{n}</span> <span className="text-muted-foreground">· {d}</span></p>
            <div className="mt-1.5 flex h-6 items-center gap-0.5">{Array.from({ length: 36 }, (_, i) => <span key={i} className="w-1 rounded-full bg-primary/50" style={{ height: `${25 + ((i * 37 + n.length * 11) % 75)}%` }} />)}</div>
            <p className="mt-1 truncate text-xs text-muted-foreground">{t}</p>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-2 bg-primary/8 px-4 py-3 text-sm"><Check className="size-4 text-success" aria-hidden />AI 决议：采用 B 方案，周五交付高保真</div>
    </div>
  )
}

export default function HeroSectionRelay() {
  const [variant, setVariant] = useState(0)
  const [layout, setLayout] = useState<LayoutId>('左文右图')
  const [glow, setGlow] = useState(true)
  const [proof, setProof] = useState(true)
  const [email, setEmail] = useState('')
  const [joined, setJoined] = useState(false)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => { setSeconds(0); const t = setInterval(() => setSeconds(s => Math.min(3, s + 1)), 1000); return () => clearInterval(t) }, [variant, layout])
  const V = HEADLINES[variant]
  const split = LAYOUTS[layout] === 'split'
  const submit = (e: FormEvent) => { e.preventDefault(); if (/.+@.+\..+/.test(email)) setJoined(true) }

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background text-foreground">
      <section className="relative isolate flex min-h-svh flex-col overflow-hidden">
        {glow && (
          <svg aria-hidden className="absolute inset-0 -z-10 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 100 60">
            <defs><radialGradient id="relay-glow"><stop offset="0" style={{ stopColor: 'var(--primary)' }} stopOpacity="0.22" /><stop offset="1" style={{ stopColor: 'var(--primary)' }} stopOpacity="0" /></radialGradient></defs>
            <ellipse cx={split ? 72 : 50} cy="22" rx="48" ry="30" fill="url(#relay-glow)" className="transition-all duration-700" />
          </svg>
        )}
        <header className="flex items-center justify-between px-6 py-5 lg:px-12">
          <span className="flex items-center gap-2 text-lg font-strong"><Mic className="size-5 text-primary" aria-hidden />Relay</span>
          <nav className="hidden gap-8 text-sm text-muted-foreground md:flex"><span>产品</span><span>客户案例</span><span>定价</span><span>博客</span></nav>
          <span className="text-sm">登录</span>
        </header>

        <div className={cn('flex flex-1 items-center gap-12 px-6 py-12 lg:px-12', split ? 'flex-col lg:flex-row' : 'flex-col text-center')}>
          <div className={cn(split ? 'flex-1' : 'mx-auto max-w-4xl')}>
            <p className={cn('inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-sm', !split && 'mx-auto')}><span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">新</span>AI 会议纪要已支持 12 种语言</p>
            <h1 key={variant} className="sr-h mt-6 text-5xl leading-tight tracking-tight lg:text-7xl">{V.h}</h1>
            <p className={cn('mt-6 max-w-xl text-lg text-muted-foreground lg:text-xl', !split && 'mx-auto')}>{V.s}</p>
            {joined ? (
              <p className={cn('mt-10 inline-flex items-center gap-2 rounded-xl bg-success/12 px-5 py-4 font-strong text-success')}><Check className="size-5" aria-hidden />已加入候补名单，我们会发邮件到 {email}</p>
            ) : (
              <form onSubmit={submit} className={cn('mt-10 flex max-w-lg flex-wrap gap-3', !split && 'mx-auto justify-center')}>
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="工作邮箱" aria-label="工作邮箱" className="sr-field h-control-lg min-w-0 flex-1 px-4 text-base" />
                <button type="submit" className="sr-btn sr-btn-solid flex h-control-lg items-center gap-2 bg-primary px-6 font-strong text-primary-foreground">免费试用 14 天<ArrowRight className="size-4" aria-hidden /></button>
              </form>
            )}
            <button type="button" className={cn('mt-4 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground', !split && 'mx-auto')}><CirclePlay className="size-4" aria-hidden />看 90 秒演示</button>
            {proof && (
              <div className={cn('mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground', !split && 'justify-center')}>
                <span className="flex items-center gap-1 text-warning">{[0, 1, 2, 3, 4].map(i => <Star key={i} className="size-4 fill-current" aria-hidden />)}</span>
                <span>4.9 / 5 · 来自 1,200+ 团队</span>
                <span className="flex items-center gap-1.5"><Users className="size-4" aria-hidden />38,000 名用户</span>
              </div>
            )}
          </div>
          {split && <div className="w-full max-w-xl flex-1"><ProductShot /></div>}
        </div>

        {proof && <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-3 border-t border-border px-6 py-6 text-lg font-strong text-muted-foreground">{LOGOS.map(l => <span key={l}>{l}</span>)}</div>}
      </section>

      <aside className="sticky bottom-4 z-10 mx-auto mb-4 flex w-fit flex-wrap items-center gap-3 rounded-2xl border border-border bg-background/95 px-4 py-3 text-sm shadow-lg backdrop-blur-md">
        <span className="font-strong">调参</span>
        <span className="flex items-center gap-1">标题 A/B/C{HEADLINES.map((_, i) => <button key={i} type="button" aria-pressed={variant === i} onClick={() => setVariant(i)} className={cn('size-7 rounded-md', variant === i ? 'bg-foreground text-background' : 'bg-muted')}>{'ABC'[i]}</button>)}</span>
        {(Object.keys(LAYOUTS) as LayoutId[]).map(l => <button key={l} type="button" aria-pressed={layout === l} onClick={() => setLayout(l)} className={cn('rounded-md px-2.5 py-1', layout === l ? 'bg-foreground text-background' : 'bg-muted')}>{l}</button>)}
        <button type="button" aria-pressed={glow} onClick={() => setGlow(!glow)} className={cn('rounded-md px-2.5 py-1', glow ? 'bg-foreground text-background' : 'bg-muted')}>品牌光晕</button>
        <button type="button" aria-pressed={proof} onClick={() => setProof(!proof)} className={cn('rounded-md px-2.5 py-1', proof ? 'bg-foreground text-background' : 'bg-muted')}>社会证明</button>
        <span className="flex items-center gap-1.5 text-muted-foreground"><Timer className="size-4" aria-hidden />3 秒测试 <span className="sr-num flex gap-0.5">{[1, 2, 3].map(i => <span key={i} className={cn('h-2 w-4 rounded-full', seconds >= i ? 'bg-primary' : 'bg-muted')} />)}</span></span>
      </aside>

      <section className="grid gap-6 px-6 pb-16 md:grid-cols-3 lg:px-12">
        {FEATS.map(({ icon: Icon, t, d }) => (
          <article key={t} className="sr-card p-6"><Icon className="size-6 text-primary" aria-hidden /><h2 className="sr-h mt-3 text-xl">{t}</h2><p className="mt-1 text-muted-foreground">{d}</p></article>
        ))}
      </section>
    </div>
  )
}
