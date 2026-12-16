import { useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Bath, BedDouble, Droplets, Fan, Flame, Lightbulb, Power, Snowflake, Sofa, Sun } from 'lucide-react'
import { cn } from '../lib/cn'

// 新拟物化 · Neumorphism —— 「Pulse」智能温控面板：元素与底同色，一亮一暗两道反向阴影塑形
type Light = { dx: number; dy: number }
const ROOMS = [['客厅', Sofa], ['卧室', BedDouble], ['浴室', Bath]] as const
const MODES = [['制热', Flame], ['制冷', Snowflake], ['送风', Fan], ['除湿', Droplets]] as const
const BLURS = { 柔: 'blur-xl', 中: 'blur-lg', 硬: 'blur-sm' } as const
type BlurId = keyof typeof BLURS

/** 凸起：背后一层暗影（光源反方向）+ 一层亮影（光源方向），都与底色同族并模糊 */
function Raised({ light, depth, blur, className, r, children, pressed, a11y }: {
  light: Light; depth: number; blur: BlurId; className?: string; r: string; children: ReactNode; pressed?: boolean; a11y: boolean
}) {
  const o = pressed ? 0 : depth
  return (
    <span className={cn('relative isolate block', r, className)}>
      <span aria-hidden className={cn('absolute inset-0 -z-10 bg-shade-ink transition-transform duration-200', r, BLURS[blur])}
        style={{ transform: `translate(${light.dx * o}px, ${light.dy * o}px)` }}><span className={cn('absolute inset-0 bg-shade-ink', r)} /></span>
      <span aria-hidden className={cn('absolute inset-0 -z-10 bg-background transition-transform duration-200', r, BLURS[blur])}
        style={{ transform: `translate(${-light.dx * o}px, ${-light.dy * o}px)` }} />
      <span className={cn('relative block size-full overflow-hidden bg-muted', r, a11y && 'ring-2 ring-foreground/40')}>
        {pressed && <>
          <span aria-hidden className={cn('absolute -inset-3 border-12 border-shade-ink blur-md', r)} style={{ transform: `translate(${-light.dx * depth * 0.6}px, ${-light.dy * depth * 0.6}px)` }} />
          <span aria-hidden className={cn('absolute -inset-3 border-8 border-background blur-md', r)} style={{ transform: `translate(${light.dx * depth * 0.6}px, ${light.dy * depth * 0.6}px)` }} />
        </>}
        <span className="relative flex size-full items-center justify-center">{children}</span>
      </span>
    </span>
  )
}

export default function NeumorphismThermostat() {
  const [angle, setAngle] = useState(135)
  const [depth, setDepth] = useState(10)
  const [blur, setBlur] = useState<BlurId>('中')
  const [a11y, setA11y] = useState(false)
  const [room, setRoom] = useState(0)
  const [mode, setMode] = useState(0)
  const [temp, setTemp] = useState(22.5)
  const [on, setOn] = useState({ power: true, light: false, eco: true })
  const dial = useRef<HTMLDivElement>(null)
  const rad = (angle * Math.PI) / 180
  const light: Light = { dx: Math.cos(rad), dy: Math.sin(rad) }
  const P = { light, depth, blur, a11y }

  const setFromPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = dial.current?.getBoundingClientRect()
    if (!r || e.buttons !== 1) return
    const a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI
    const sweep = ((a + 360 + 225) % 360) // 左下 → 右下 270°
    if (sweep > 270) return
    setTemp(Math.round((16 + (sweep / 270) * 14) * 2) / 2)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); setTemp(t => Math.min(30, t + 0.5)) }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); setTemp(t => Math.max(16, t - 0.5)) }
  }
  const knob = ((temp - 16) / 14) * 270 - 225

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-muted text-foreground">
      <header className="flex items-center justify-between px-6 py-6 lg:px-14">
        <span className="sr-h text-2xl">Pulse<span className="text-primary">.</span></span>
        <div className="flex gap-5">
          {ROOMS.map(([name, Icon], i) => (
            <button key={name} type="button" aria-pressed={room === i} onClick={() => setRoom(i)} className="text-sm">
              <Raised {...P} pressed={room === i} r="rounded-2xl" className="size-14"><Icon className={cn('size-5', room === i ? 'text-primary' : 'text-muted-foreground')} aria-hidden /></Raised>
              <span className="mt-2 block text-center text-muted-foreground">{name}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="grid gap-12 px-6 py-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:px-14">
        <section className="flex flex-col items-center" aria-label="温度旋钮">
          <div ref={dial} role="slider" tabIndex={0} aria-label="目标温度" aria-valuemin={16} aria-valuemax={30} aria-valuenow={temp}
            onKeyDown={onKey} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setFromPointer(e) }} onPointerMove={setFromPointer}
            className="relative size-80 cursor-grab touch-none rounded-full lg:size-96">
            <Raised {...P} r="rounded-full" className="size-full">
              <Raised {...P} pressed r="rounded-full" className="size-3/4">
                <span className="flex flex-col items-center">
                  <span className="text-sm text-muted-foreground">{ROOMS[room][0]} · 目标</span>
                  <span className="sr-num text-7xl font-strong">{temp.toFixed(1)}<span className="text-3xl">°</span></span>
                  <span className="text-sm text-muted-foreground">当前 21.8° · 湿度 46%</span>
                </span>
              </Raised>
            </Raised>
            <span aria-hidden className="pointer-events-none absolute inset-0 transition-transform duration-150" style={{ transform: `rotate(${knob}deg)` }}>
              <span className="absolute top-1/2 right-3 size-4 -translate-y-1/2 rounded-full bg-primary" />
            </span>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">拖动外圈或用方向键调温 · 16°–30°</p>
        </section>

        <section className="flex flex-col gap-8">
          <div className="grid grid-cols-4 gap-5">
            {MODES.map(([name, Icon], i) => (
              <button key={name} type="button" aria-pressed={mode === i} onClick={() => setMode(i)}>
                <Raised {...P} pressed={mode === i} r="rounded-3xl" className="aspect-square">
                  <span className="flex flex-col items-center gap-1 text-sm"><Icon className={cn('size-6', mode === i ? 'text-primary' : 'text-muted-foreground')} aria-hidden />{name}</span>
                </Raised>
              </button>
            ))}
          </div>
          {([['power', '主机电源', Power], ['light', '氛围灯', Lightbulb], ['eco', '节能模式', Sun]] as const).map(([k, label, Icon]) => (
            <div key={k} className="flex items-center justify-between">
              <span className="flex items-center gap-3 text-lg"><Icon className="size-5 text-muted-foreground" aria-hidden />{label}</span>
              <button type="button" role="switch" aria-checked={on[k]} aria-label={label} onClick={() => setOn({ ...on, [k]: !on[k] })}>
                <Raised {...P} pressed r="rounded-full" className="h-10 w-20">
                  <span className={cn('absolute top-1 size-8 transition-all duration-300', on[k] ? 'left-11' : 'left-1')}>
                    <Raised {...P} r="rounded-full" className="size-full"><span className={cn('size-2 rounded-full', on[k] ? 'bg-primary' : 'bg-muted-foreground')} /></Raised>
                  </span>
                </Raised>
              </button>
            </div>
          ))}

          <Raised {...P} r="rounded-3xl">
            <div className="w-full space-y-4 p-6">
              <p className="font-strong">调参 · 光源与深度</p>
              <label className="block text-sm">光源方向 <span className="sr-num text-muted-foreground">{angle}°</span>
                <input type="range" min={0} max={359} value={angle} onChange={e => setAngle(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
              <label className="block text-sm">阴影距离 <span className="sr-num text-muted-foreground">{depth}px</span>
                <input type="range" min={2} max={16} value={depth} onChange={e => setDepth(Number(e.target.value))} className="mt-1 w-full accent-primary" /></label>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                模糊
                {(Object.keys(BLURS) as BlurId[]).map(b => (
                  <button key={b} type="button" aria-pressed={blur === b} onClick={() => setBlur(b)} className={cn('rounded-full px-3 py-1', blur === b ? 'bg-foreground text-background' : 'text-muted-foreground')}>{b}</button>
                ))}
                <button type="button" aria-pressed={a11y} onClick={() => setA11y(!a11y)} className={cn('ml-auto rounded-full px-3 py-1', a11y ? 'bg-foreground text-background' : 'border border-foreground/30')}>可访问描边</button>
              </div>
              <p className="text-xs text-muted-foreground">新拟物对比度低：主按钮与表单请开启描边或换用其他风格。</p>
            </div>
          </Raised>
        </section>
      </main>
    </div>
  )
}
