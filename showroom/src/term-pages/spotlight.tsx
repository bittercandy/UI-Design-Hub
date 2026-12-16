import { useState, type PointerEvent } from 'react'
import { Aperture, AudioLines, Captions, Film, Folder, Shuffle, Users, type LucideIcon } from 'lucide-react'

const tools: [LucideIcon, string, string, string, string][] = [
  [Folder, '素材池', 'MEDIA', '归档 184 个镜头', '按拍摄日和机位归类，标记缺少场记的片段。'],
  [Film, '粗剪台', 'CUT', '编排 16 条片段', '把入选镜头放到主轨，先确定开场的节奏。'],
  [AudioLines, '声音', 'MIX', '检查 4 路音轨', '独听人声与环境音，定位需要补录的段落。'],
  [Captions, '字幕', 'TYPE', '校正 308 句对白', '对齐时码，统一人名并限制每行字数。'],
  [Users, '审片', 'REVIEW', '处理 12 条批注', '逐帧查看导演标记，按负责人分配修改。'],
  [Shuffle, '交付', 'OUTPUT', '管理 3 种画幅', '检查竖版安全区，分别准备影院与移动端版本。']
]

export default function FocusMatrix() {
  const [selected, setSelected] = useState(1)
  const [radius, setRadius] = useState(180)
  const [pinned, setPinned] = useState<number[]>([0, 1])
  const [Icon, title, , task, detail] = tools[selected]
  const saved = pinned.includes(selected)

  // 只更新命中的卡片，不为指针的每一帧重绘整张矩阵。
  function light(event: PointerEvent<HTMLButtonElement>) {
    const node = event.currentTarget
    const rect = node.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    node.style.backgroundImage = `radial-gradient(${radius}px circle at ${x}px ${y}px, var(--primary), transparent 80%)`
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Aperture aria-hidden className="size-6 text-primary" />
          剪辑间 / FRAMEWORK
        </div>
        <span className="font-mono text-sm text-muted-foreground">工作区 · 后期制作</span>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 py-8">
        <div>
          <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">PROJECT 06 / 潮汐纪录片</p>
          <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">制作工具箱</h1>
        </div>
        <div className="w-full sm:w-64">
          <label className="grid min-w-0 gap-2 text-sm">
            <span className="flex items-center justify-between gap-4">
              探照范围
              <span className="font-mono tabular-nums text-primary">{radius} px</span>
            </span>
            <input
              type="range"
              min={80}
              max={320}
              step={10}
              value={radius}
              onChange={event => setRadius(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-primary"
            />
          </label>
        </div>
      </div>
      <div className="grid flex-1 items-center gap-6 pb-8 xl:grid-cols-4">
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:col-span-3" aria-label="工具">
          {tools.map(([Symbol, label, code, desc], i) => (
            <button
              key={code}
              className="rounded-xl bg-border p-0.5 text-left aria-pressed:ring-2 aria-pressed:ring-primary"
              aria-pressed={selected === i}
              onPointerMove={light}
              onPointerDown={light}
              onPointerLeave={event => { event.currentTarget.style.backgroundImage = '' }}
              onClick={() => setSelected(i)}
            >
              <span className="flex h-full min-h-52 flex-col justify-between gap-8 rounded-xl bg-card/90 p-6">
                <span className="flex flex-wrap items-center justify-between gap-4">
                  <Symbol className="size-8 text-primary" />
                  <span className="font-mono text-sm uppercase tracking-widest text-muted-foreground">{code}</span>
                </span>
                <span>
                  <strong className="block text-2xl">{label}</strong>
                  <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">{desc}</span>
                </span>
              </span>
            </button>
          ))}
        </section>
        <section className="flex min-w-0 flex-col justify-center gap-6 py-8 lg:pl-8">
          <Icon className="size-10 text-primary" />
          <h2 className="text-3xl">{title}</h2>
          <p>{task}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{detail}</p>
          <button
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50"
            aria-pressed={saved}
            onClick={() => setPinned(saved ? pinned.filter(i => i !== selected) : [...pinned, selected])}
          >
            {saved ? '从快捷栏移除' : '固定到快捷栏'}
          </button>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-5 text-sm">
        <span>快捷栏 / {pinned.length}</span>
        <div className="flex flex-wrap items-center gap-3">
          {!pinned.length && <span className="text-sm leading-relaxed text-muted-foreground">选中工具即可固定</span>}
          {pinned.map(i => (
            <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" key={i} onClick={() => setSelected(i)}>{tools[i][1]}</button>
          ))}
        </div>
      </footer>
    </main>
  )
}
