import { useRef, useState, type UIEvent } from 'react'
import { BookOpen, GitBranch, Hash, Search } from 'lucide-react'
import { cn } from '../lib/cn'

// 粘性导航 · Sticky Nav —— 「Tidepool」开发者文档：导航吸顶，滚动后补模糊与阴影，并按当前章节高亮
const SECTIONS = [
  { id: 'intro', title: '简介', body: 'Tidepool 是一个面向边缘节点的轻量消息队列。单二进制、零依赖，在 64MB 内存的设备上也能稳定处理每秒 2 万条消息。' },
  { id: 'install', title: '安装', body: '通过包管理器安装，或直接下载对应架构的二进制文件。首次启动会在当前目录生成 tidepool.toml 配置文件。', code: 'brew install tidepool\ntidepool init --name edge-01' },
  { id: 'topics', title: '主题与分区', body: '每个主题可配置分区数与保留策略。分区是并行消费的最小单位，建议与消费者实例数保持一致。', code: 'tidepool topic create sensors --partitions 4 --retain 72h' },
  { id: 'consume', title: '消费者组', body: '同一消费者组内的实例自动均分分区。实例上下线时触发再平衡，默认在 3 秒内完成。' },
  { id: 'deploy', title: '部署', body: '推荐以 systemd 服务方式运行。集群模式需要至少 3 个节点以满足多数派选举。', code: 'systemctl enable --now tidepool' },
  { id: 'faq', title: '常见问题', body: '消息是否有序？—— 分区内严格有序，跨分区不保证。是否支持事务？—— 2.0 起支持幂等生产与单分区事务。' }
]
const MODES = { 常驻: 'pin', 下滑隐藏: 'auto' } as const
type ModeId = keyof typeof MODES

export default function StickyNavDocs() {
  const [mode, setMode] = useState<ModeId>('常驻')
  const [progress, setProgress] = useState(true)
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [active, setActive] = useState('intro')
  const [pct, setPct] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const last = useRef(0)

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget, top = el.scrollTop
    setScrolled(top > 20)
    setPct(top / Math.max(1, el.scrollHeight - el.clientHeight))
    if (MODES[mode] === 'auto') setHidden(top > last.current && top > 120)
    else setHidden(false)
    last.current = top
    // 章节高亮：取顶部 + 导航高度之下的最后一个章节
    let cur = SECTIONS[0].id
    for (const s of SECTIONS) {
      const node = el.querySelector<HTMLElement>(`#tp-${s.id}`)
      if (node && node.offsetTop - 96 <= top) cur = s.id
    }
    setActive(cur)
  }
  const go = (id: string) => box.current?.querySelector(`#tp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background px-4 py-6 text-foreground lg:px-12">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="font-strong">调参</span>
        {(Object.keys(MODES) as ModeId[]).map(m => <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setHidden(false) }} className={cn('rounded-full px-3 py-1', mode === m ? 'bg-foreground text-background' : 'bg-muted')}>{m}</button>)}
        <button type="button" aria-pressed={progress} onClick={() => setProgress(!progress)} className={cn('rounded-full px-3 py-1', progress ? 'bg-foreground text-background' : 'bg-muted')}>阅读进度条</button>
        <span className="sr-num text-muted-foreground">scrollTop &gt; 20 → {scrolled ? '已加模糊 + 阴影' : '透明'} · 当前章节：{SECTIONS.find(s => s.id === active)?.title}</span>
      </div>

      <div ref={box} onScroll={onScroll} className="relative h-svh max-h-176 overflow-y-auto rounded-2xl border border-border bg-background">
        <header className={cn('sticky top-0 z-20 border-b transition-all duration-300',
          scrolled ? 'border-border bg-background/75 shadow-sm backdrop-blur-md' : 'border-transparent bg-transparent',
          hidden && '-translate-y-full')}>
          <div className="flex items-center gap-6 px-6 py-3">
            <span className="flex items-center gap-2 font-strong"><BookOpen className="size-5 text-primary" aria-hidden />Tidepool Docs</span>
            <nav className="hidden flex-1 gap-1 md:flex" aria-label="章节">
              {SECTIONS.map(s => (
                <button key={s.id} type="button" aria-current={active === s.id ? 'true' : undefined} onClick={() => go(s.id)}
                  className={cn('relative rounded-md px-3 py-1.5 text-sm transition-colors', active === s.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                  {s.title}
                  <span className={cn('absolute inset-x-3 -bottom-3 h-0.5 rounded-full bg-primary transition-opacity', active === s.id ? 'opacity-100' : 'opacity-0')} />
                </button>
              ))}
            </nav>
            <span className="ml-auto flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground"><Search className="size-4" aria-hidden />搜索文档</span>
            <GitBranch className="size-5 text-muted-foreground" aria-hidden />
          </div>
          {progress && <span className="absolute bottom-0 left-0 h-0.5 bg-primary" style={{ width: `${pct * 100}%` }} />}
        </header>

        <div className="-mt-14 bg-muted px-6 pt-28 pb-16">
          <p className="text-sm text-primary">v2.4 · 稳定版</p>
          <h1 className="sr-h mt-2 text-5xl">边缘节点上的<br />可靠消息队列</h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">向下滚动这份文档：导航会吸附在顶部，越过 20px 后补上背景模糊与阴影，并跟随你的阅读位置高亮章节。</p>
        </div>

        <article className="mx-auto max-w-3xl px-6 pb-96">
          {SECTIONS.map(s => (
            <section key={s.id} id={`tp-${s.id}`} className="scroll-mt-20 border-b border-border py-12">
              <h2 className="sr-h group flex items-center gap-2 text-3xl">{s.title}<Hash className="size-5 text-muted-foreground opacity-0 group-hover:opacity-100" aria-hidden /></h2>
              <p className="mt-4 text-lg leading-relaxed">{s.body}</p>
              <p className="mt-4 leading-relaxed text-muted-foreground">在生产环境中，我们建议为每个节点开启指标导出，并在仪表盘中观察消费延迟与积压量。当积压持续增长时，优先增加分区与消费者实例，而不是加大单实例批量。</p>
              {s.code && <pre className="mt-6 overflow-x-auto rounded-xl bg-foreground p-4 font-mono text-sm text-background">{s.code}</pre>}
            </section>
          ))}
        </article>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">position: sticky; top: 0 · scroll-margin-top 让锚点不被导航遮挡 · 小屏可切到「下滑隐藏」避免吸顶栏挤占内容</p>
    </div>
  )
}
