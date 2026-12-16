import { useState, type ReactNode } from 'react'
import { ChevronDown, Layers, Rocket, Server, SlidersHorizontal } from 'lucide-react'
import { Switch } from '../components/ui/form'
import { useReducedMotion } from '../craft/kit'
import { cn } from '../lib/cn'

// 渐进式披露 · Progressive Disclosure —— 「Nimbus 云主机」创建页：只露出高频的 3 项，低频细节折叠在“高级选项”后
const REGIONS = ['华东 · 上海', '华北 · 北京', '华南 · 广州', '新加坡']
const SIZES = [{ id: 's', label: '2 核 4G', price: 89 }, { id: 'm', label: '4 核 8G', price: 168 }, { id: 'l', label: '8 核 16G', price: 329 }]
const ctl = 'h-control-md w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring'

function Collapse({ open, id, children, reduced, ms }: { open: boolean; id: string; children: ReactNode; reduced: boolean; ms: number }) {
  return (
    <div id={id} inert={!open} className={cn('grid ease-out', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]', !reduced && 'transition-[grid-template-rows]')} style={{ transitionDuration: `${ms}ms` }}>
      <div className="overflow-hidden">{children}</div>
    </div>
  )
}
function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center sm:gap-6">
      <div><p className="text-sm font-strong">{label}</p>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
      <div>{children}</div>
    </div>
  )
}

export default function ProgressiveDisclosurePage() {
  const reduced = useReducedMotion()
  const [flat, setFlat] = useState(false)
  const [ms, setMs] = useState(300)
  const [adv, setAdv] = useState(false)
  const [expert, setExpert] = useState(false)
  const [name, setName] = useState('web-prod-01')
  const [region, setRegion] = useState(REGIONS[0])
  const [size, setSize] = useState('m')
  const [backup, setBackup] = useState(true)
  const [ipv6, setIpv6] = useState(false)
  const [opens, setOpens] = useState(0)
  const [created, setCreated] = useState<string | null>(null)

  const showAdv = flat || adv
  const showExpert = flat || (adv && expert)
  const visible = 3 + (showAdv ? 4 : 0) + (showExpert ? 3 : 0)
  const total = 10
  const price = (SIZES.find(s => s.id === size)?.price ?? 0) + (backup ? 12 : 0)

  return (
    <main className="mx-auto flex min-h-full w-full max-w-[1680px] flex-col bg-background px-4 text-foreground sm:px-7 xl:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading text-lg font-strong tracking-tight">
          <Server aria-hidden className="size-6 text-primary" />Nimbus 云 · 创建实例
        </div>
        <span className="font-mono text-sm text-muted-foreground">渐进式披露 · Progressive Disclosure</span>
      </header>

      <section className="py-8">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">grid-template-rows: 0fr → 1fr · inert</p>
        <h1 className="mt-3 text-3xl font-strong tracking-tight sm:text-5xl">先给三个问题，剩下的需要时再问</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">九成用户只关心名称、地域和规格。磁盘、网络、标签这些低频项收进“高级选项”，专家参数再藏一层；折叠区设为 inert，Tab 键不会跳进看不见的控件。右侧可切换为“全部平铺”对比认知负担。</p>
      </section>

      <div className="grid flex-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form className="flex min-w-0 flex-col gap-6 rounded-xl border border-border bg-card p-6 sm:p-8" onSubmit={e => { e.preventDefault(); setCreated(`${name} · ${region} · ${SIZES.find(s => s.id === size)?.label}`) }}>
          <Row label="实例名称"><input value={name} onChange={e => setName(e.currentTarget.value)} className={ctl} aria-label="实例名称" /></Row>
          <Row label="地域" hint="离用户越近越快">
            <select value={region} onChange={e => setRegion(e.currentTarget.value)} className={ctl} aria-label="地域">{REGIONS.map(r => <option key={r}>{r}</option>)}</select>
          </Row>
          <Row label="规格">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="规格">
              {SIZES.map(s => (
                <button key={s.id} type="button" role="radio" aria-checked={size === s.id} onClick={() => setSize(s.id)}
                  className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-checked:border-primary aria-checked:bg-muted">
                  <span className="block font-strong">{s.label}</span><span className="font-mono text-xs text-muted-foreground">¥{s.price}/月</span>
                </button>
              ))}
            </div>
          </Row>

          {!flat && (
            <button type="button" aria-expanded={adv} aria-controls="pd-adv" onClick={() => { setAdv(!adv); if (!adv) setOpens(n => n + 1) }}
              className="flex items-center gap-2 self-start rounded-md px-2 py-1 text-sm font-strong text-primary hover:bg-accent">
              <SlidersHorizontal aria-hidden className="size-4" />高级选项<span className="font-normal text-muted-foreground">（磁盘、网络、备份、标签）</span>
              <ChevronDown aria-hidden className={cn('size-4', !reduced && 'transition-transform duration-300', adv && 'rotate-180')} />
            </button>
          )}
          <Collapse id="pd-adv" open={showAdv} reduced={reduced} ms={ms}>
            <div className="grid gap-6 rounded-lg border border-border bg-muted p-5">
              <Row label="系统盘"><select className={ctl} aria-label="系统盘" defaultValue="ssd"><option value="ssd">SSD 云盘 · 40 GB</option><option value="essd">ESSD · 100 GB</option></select></Row>
              <Row label="私有网络 VPC"><select className={ctl} aria-label="私有网络" defaultValue="default"><option value="default">默认 VPC（172.16.0.0/16）</option><option value="new">新建 VPC…</option></select></Row>
              <Row label="自动备份" hint="每日 03:00，保留 7 天"><Switch checked={backup} onChange={setBackup} label={backup ? '已开启 · +¥12/月' : '未开启'} /></Row>
              <Row label="标签"><input defaultValue="env:prod, team:web" className={cn(ctl, 'font-mono')} aria-label="标签" /></Row>
              {!flat && (
                <button type="button" aria-expanded={expert} aria-controls="pd-expert" onClick={() => setExpert(!expert)} className="flex items-center gap-2 self-start rounded-md px-2 py-1 text-sm text-primary hover:bg-accent">
                  <Layers aria-hidden className="size-4" />专家设置<ChevronDown aria-hidden className={cn('size-4', !reduced && 'transition-transform duration-300', expert && 'rotate-180')} />
                </button>
              )}
              <Collapse id="pd-expert" open={showExpert} reduced={reduced} ms={ms}>
                <div className="grid gap-6 rounded-lg border border-dashed border-border bg-background p-5">
                  <Row label="IPv6"><Switch checked={ipv6} onChange={setIpv6} label={ipv6 ? '分配 IPv6 地址' : '仅 IPv4'} /></Row>
                  <Row label="用户数据" hint="cloud-init 脚本"><textarea rows={2} defaultValue="#!/bin/bash" className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-ring" aria-label="用户数据" /></Row>
                  <Row label="置放群组"><select className={ctl} aria-label="置放群组" defaultValue="none"><option value="none">不使用</option><option value="spread">分散部署</option></select></Row>
                </div>
              </Collapse>
            </div>
          </Collapse>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
            <p className="text-sm text-muted-foreground">预计费用 <span className="font-numeric text-2xl font-strong text-foreground tabular-nums">¥{price}</span> /月</p>
            <button type="submit" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90"><Rocket aria-hidden className="size-4" />立即创建</button>
          </div>
          {created && <p role="status" className="rounded-md bg-success px-4 py-2 text-sm text-success-foreground">已提交创建：{created}</p>}
        </form>

        <aside className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
          <h2 className="text-xl font-strong">实时调参</h2>
          <div className="rounded-lg bg-muted p-4">
            <p className="text-sm text-muted-foreground">当前可见字段</p>
            <p className="mt-1 font-numeric text-4xl font-strong tabular-nums"><span className="text-primary">{visible}</span><span className="text-muted-foreground"> / {total}</span></p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-background" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={visible} aria-label="认知负担">
              <div className={cn('h-full rounded-full', visible > 6 ? 'bg-warning' : 'bg-primary', !reduced && 'transition-[width] duration-300')} style={{ width: `${(visible / total) * 100}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">首屏只需决策 3 项；“高级选项”被展开 {opens} 次</p>
          </div>
          <label className="grid gap-2 text-sm">
            <span className="flex justify-between">展开过渡时长<span className="font-mono text-primary tabular-nums">{ms} ms</span></span>
            <input type="range" min={0} max={800} step={50} value={ms} onChange={e => setMs(e.currentTarget.valueAsNumber)} className="w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" aria-pressed={flat} onClick={() => setFlat(!flat)} className="rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-destructive aria-pressed:text-destructive">
            对比：全部平铺（不做披露）
          </button>
          <button type="button" onClick={() => { setAdv(false); setExpert(false); setFlat(false) }} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-strong text-primary-foreground hover:opacity-90">
            <ChevronDown aria-hidden size={16} />全部收起
          </button>
          <p className="text-sm text-muted-foreground">忌用：关键信息或必填项不能藏起来；多数用户都要用到的设置应直接展示。</p>
        </aside>
      </div>

      <footer className="flex flex-wrap gap-4 border-t border-border py-5 font-mono text-sm text-muted-foreground">
        <span>grid-template-rows: 0fr → 1fr</span><span>transition: {ms}ms ease-out</span><span>aria-expanded + aria-controls</span><span>折叠区 inert</span>
      </footer>
    </main>
  )
}
