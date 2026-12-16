import { useRef, useState, type UIEvent } from 'react'
import { BookUser, Phone, Search, TriangleAlert } from 'lucide-react'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 粘性滚动 · Sticky Scroll —— 「Relay」团队通讯录：字母分组头吸顶，直到被下一个分组头推走
const GROUPS: [string, [string, string][]][] = [
  ['A', [['安然', '品牌设计'], ['艾琳', '海外市场'], ['敖翔', '安全工程']]],
  ['B', [['白露', '用户研究'], ['包一凡', '数据分析'], ['贝思远', '法务']]],
  ['C', [['陈默', '移动端'], ['程远', '架构'], ['崔航', '运维'], ['曹佳', '招聘']]],
  ['D', [['邓琪', '财务'], ['丁一', '后端']]],
  ['L', [['林夏', '产品经理'], ['刘洋', '前端'], ['陆遥', '视觉设计'], ['李青', '客服主管']]],
  ['S', [['苏禾', '设计负责人'], ['宋雨', '测试'], ['孙悦', '内容运营']]],
  ['W', [['王川', '销售'], ['吴桐', '商务拓展'], ['温言', '行政']]],
  ['X', [['许多', '算法'], ['夏至', '增长'], ['徐晴', '人力资源']]],
  ['Z', [['周远', '后端'], ['张弛', 'CTO'], ['赵一', '实习生'], ['郑好', '社区运营']]]
]

export default function StickyContacts() {
  const reduced = useReducedMotion()
  const [blur, setBlur] = useState(true)
  const [stack, setStack] = useState(false)
  const [trap, setTrap] = useState(false)
  const [current, setCurrent] = useState('A')
  const box = useRef<HTMLDivElement>(null)
  const heads = useRef<Record<string, HTMLElement | null>>({})
  const offset = stack ? 56 : 0

  function onScroll(e: UIEvent<HTMLDivElement>) {
    const top = e.currentTarget.scrollTop + offset + 1
    let cur = GROUPS[0][0]
    for (const [k] of GROUPS) { const el = heads.current[k]; if (el && el.parentElement && el.parentElement.offsetTop <= top) cur = k }
    setCurrent(cur)
  }
  const jump = (k: string) => {
    const sec = heads.current[k]?.parentElement
    if (sec && box.current) box.current.scrollTo({ top: sec.offsetTop - offset, behavior: reduced ? 'auto' : 'smooth' })
  }
  const total = GROUPS.reduce((n, g) => n + g[1].length, 0)

  const list = GROUPS.map(([k, people]) => (
    <section key={k} aria-label={`${k} 组`}>
      <h2
        ref={el => { heads.current[k] = el }}
        className={cn('sticky z-10 border-y border-border px-6 py-2 font-mono text-sm font-strong', stack ? 'top-14' : 'top-0', blur ? 'bg-background/75 backdrop-blur-md' : 'bg-muted')}
      >
        {k}<span className="ml-2 font-sans font-body text-muted-foreground">{people.length} 人</span>
      </h2>
      <ul>
        {people.map(([name, role]) => (
          <li key={name} className="flex items-center gap-4 border-b border-border px-6 py-4 hover:bg-accent">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-strong text-secondary-foreground">{name.slice(-1)}</span>
            <span className="min-w-0 flex-1"><span className="block font-strong">{name}</span><span className="text-sm text-muted-foreground">{role}</span></span>
            <button type="button" aria-label={`呼叫 ${name}`} className="rounded-full p-2 text-muted-foreground hover:bg-background hover:text-primary"><Phone aria-hidden className="size-4" /></button>
          </li>
        ))}
      </ul>
    </section>
  ))

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <BookUser aria-hidden className="size-6 text-primary" />Relay 通讯录
        </div>
        <span className="font-mono text-sm text-muted-foreground">粘性滚动 · Sticky Scroll</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">position: sticky · top: 0</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">字母头一直跟着你，直到下一个把它推走</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">每个分组头只在自己所属的区块里吸附；区块滚完，下一组的分组头从下方顶上来，接力继续。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative min-w-0">
          <div ref={box} onScroll={onScroll} tabIndex={0} aria-label="通讯录列表，可滚动" className="relative h-svh max-h-160 overflow-y-auto rounded-xl border border-border bg-card">
            {stack && (
              <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-card px-6">
                <Search aria-hidden className="size-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">搜索 {total} 位同事</span>
              </div>
            )}
            <div className="px-6 py-10">
              <p className="text-sm text-muted-foreground">星火科技 · 全员通讯录</p>
              <p className="mt-1 text-2xl font-strong">{total} 位同事 · {GROUPS.length} 个分组</p>
            </div>
            {trap ? <div className="overflow-hidden">{list}</div> : list}
            <p className="py-12 text-center text-sm text-muted-foreground">已显示全部同事</p>
          </div>
          <nav aria-label="字母索引" className="absolute top-1/2 right-2 flex -translate-y-1/2 flex-col gap-0.5">
            {GROUPS.map(([k]) => (
              <button key={k} type="button" aria-current={current === k ? 'true' : undefined} onClick={() => jump(k)} className="rounded px-1.5 font-mono text-xs text-muted-foreground hover:text-foreground aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground">{k}</button>
            ))}
          </nav>
        </div>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <p className="rounded-lg bg-muted p-3 font-mono text-sm">当前吸附：<span className="text-primary">{current}</span> 组</p>
          <button type="button" aria-pressed={blur} onClick={() => setBlur(!blur)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">半透明 + backdrop-filter: blur(8px)</button>
          <button type="button" aria-pressed={stack} onClick={() => setStack(!stack)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-warning aria-pressed:text-warning">再叠一层吸顶搜索栏</button>
          {stack && <p className="text-sm text-warning">两层吸附头已占去 96px——小屏上这会吃掉大量可视空间。</p>}
          <button type="button" aria-pressed={trap} onClick={() => setTrap(!trap)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">给祖先加 overflow: hidden</button>
          {trap && <p className="flex gap-2 text-sm text-destructive"><TriangleAlert aria-hidden className="size-4 shrink-0" />吸附失效：overflow: hidden 的祖先成了新的滚动参照，而它本身并不滚动。</p>}
          <p className="mt-auto text-sm text-muted-foreground">点右侧字母索引可直接跳组。{reduced && ' 已开启“减少动态效果”：跳转不做平滑滚动。'}</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>position: sticky; top: {stack ? '56px' : '0'}</span><span>z-index: 1</span><span>backdrop-filter: blur(8px)</span><span>祖先不可 overflow: hidden</span>
      </footer>
    </main>
  )
}
