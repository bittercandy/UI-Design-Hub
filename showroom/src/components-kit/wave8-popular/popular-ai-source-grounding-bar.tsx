import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { ShieldAlert, ShieldCheck, ShieldX, type LucideIcon } from 'lucide-react'
import './popular-ai-source-grounding-bar.css'

export type Trust = 'solid' | 'partial' | 'stale'
export const TRUST: Record<Trust, { label: string; tone: string; Icon: LucideIcon }> = {
  solid: { label: '有据', tone: 'bg-success text-success-foreground', Icon: ShieldCheck },
  partial: { label: '部分吻合', tone: 'bg-warning text-warning-foreground', Icon: ShieldAlert },
  stale: { label: '已过时', tone: 'bg-destructive text-destructive-foreground', Icon: ShieldX }
}

/** quote 是出处里直接相关的一句；fix 是与出处一致的改写。 */
export type Claim = {
  id: string
  text: string
  trust: Trust
  source: { title: string; from: string; before: string; quote: string; after: string }
  verdict: string
  fix?: string
}
export const CLAIMS: Claim[] = [
  {
    id: 'bag', text: '折叠自行车可以带上夜车，折好以后要装进袋子。', trust: 'solid',
    source: { title: '旅客携带品须知，第 6 条', from: '鹤川铁路，2026 年 3 月起施行', before: '自行车须折叠，', quote: '并以包装袋完整包覆后方可携带上车', after: '，不得占用通道。' },
    verdict: '原文与回答一致，且仍在施行。'
  },
  {
    id: 'size', text: '折好后长、宽、高相加不能超过 160 厘米。', trust: 'solid',
    source: { title: '旅客携带品须知，第 4 条', from: '鹤川铁路，2026 年 3 月起施行', before: '每件物品', quote: '长、宽、高之和不超过 160 厘米', after: '，重量不超过 20 千克。' },
    verdict: '数字与原文相同。'
  },
  {
    id: 'rack', text: '每节车厢的行李架最多放两辆。', trust: 'partial',
    source: { title: '带小布坐夜车去鹤川', from: '旅客游记，2025 年 10 月', before: '上车晚了一点，', quote: '架子上已经有两辆车，我的只好塞到铺位底下', after: '，好在乘务员没说什么。' },
    verdict: '这是一位旅客当天的见闻，铁路没有规定数量上限。',
    fix: '行李架位置有限，上车晚了可能要放到铺位底下。'
  },
  {
    id: 'store', text: '到站后可以在鹤川站免费寄存一天。', trust: 'stale',
    source: { title: '鹤川站寄存处收费调整', from: '车站公告，2026 年 9 月 1 日', before: '自即日起，', quote: '大件行李寄存每日收费 10 元', after: '，原免费寄存服务停止。' },
    verdict: '回答依据的是旧规定，9 月起已经收费。',
    fix: '到站后可以在鹤川站寄存，大件每天 10 元。'
  }
]

/** 采用改写后，这一句就与出处一致。 */
export const settle = (claim: Claim, fixed: string[]): Claim =>
  claim.fix && fixed.includes(claim.id) ? { ...claim, text: claim.fix, trust: 'solid', verdict: '已按出处改写。' } : claim

export function tally(claims: Claim[]) {
  const count = (trust: Trust) => claims.filter(claim => claim.trust === trust).length
  if (count('solid') === claims.length) return `${claims.length} 句全部有据`
  return `共 ${claims.length} 句，${(Object.keys(TRUST) as Trust[]).filter(count).map(trust => `${count(trust)} 句${TRUST[trust].label}`).join('，')}`
}

export function roamClaim(key: string, from: number, count: number) {
  if (key === 'ArrowRight') return (from + 1) % count
  if (key === 'ArrowLeft') return (from - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularAiSourceGroundingBarDemo({ initialOpen = 'rack', initialFixed = [] }: { initialOpen?: string | null; initialFixed?: string[] }) {
  const uid = useId()
  const [open, setOpen] = useState(initialOpen)
  const [fixed, setFixed] = useState(initialFixed)
  const segments = useRef<(HTMLButtonElement | null)[]>([])
  // 用 Esc 收起时，焦点回到打开它的角标或核验段
  const opener = useRef<HTMLElement | null>(null)
  const claims = CLAIMS.map(claim => settle(claim, fixed))
  const shown = claims.find(({ id }) => id === open)

  function toggle(id: string, from: HTMLElement) {
    opener.current = from
    setOpen(open === id ? null : id)
  }
  function onEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return
    event.stopPropagation()
    const back = opener.current ?? segments.current[claims.findIndex(({ id }) => id === open)]
    setOpen(null)
    back!.focus()
  }
  function onRoam(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = roamClaim(event.key, segments.current.indexOf(document.activeElement as HTMLButtonElement), claims.length)
    if (target === null) return
    event.preventDefault()
    segments.current[target]!.focus()
  }

  return (
    <section aria-label="回答与出处核验" onKeyDown={onEscape} className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <h4 className="font-heading text-lg">能带折叠自行车上夜车吗？</h4>
      <p>
        {claims.map(({ id, text, trust }, i) => (
          <span key={id} className={`rounded-sm ${id === open ? 'bg-secondary text-secondary-foreground' : ''}`}>
            {text}
            <button type="button" aria-expanded={id === open} aria-controls={`${uid}-source`} aria-label={`出处 ${i + 1}，${TRUST[trust].label}`} onClick={event => toggle(id, event.currentTarget)} className={`pgs-cite rounded-sm font-numeric text-xs tabular-nums ${TRUST[trust].tone} ${FOCUS}`}>{i + 1}</button>
          </span>
        ))}
      </p>
      <p role="status" className="text-sm">{tally(claims)}</p>
      <div>
        <div role="group" aria-label="逐句核验结果" onKeyDown={onRoam} className="relative grid auto-cols-fr grid-flow-col gap-1">
          {claims.map(({ id, trust }, i) => {
            const { label, tone, Icon } = TRUST[trust]
            return (
              <button
                key={id}
                ref={node => { segments.current[i] = node }}
                type="button"
                aria-expanded={id === open}
                aria-controls={`${uid}-source`}
                onClick={event => toggle(id, event.currentTarget)}
                className={`pgs-segment flex min-h-touch flex-wrap items-center justify-center gap-x-2 rounded-md px-1 py-2 text-xs ${tone} ${FOCUS}`}
              >
                <Icon key={trust} aria-hidden className="pgs-icon size-5 shrink-0" />
                <span className="sr-only">第 {i + 1} 句，</span><span>{label}</span>
              </button>
            )
          })}
        </div>
        <div id={`${uid}-source`} className="pgs-panel rounded-md bg-muted p-4 pt-6 text-foreground">
          {shown ? (
            <div key={shown.id} className="pgs-source grid gap-3">
              <div>
                <p className="font-strong">{shown.source.title}</p>
                <p className="text-sm">{shown.source.from}</p>
              </div>
              <blockquote className="border-s-2 border-primary ps-3">
                {shown.source.before}<mark className="bg-card font-strong text-card-foreground">{shown.source.quote}</mark>{shown.source.after}
              </blockquote>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">{shown.verdict}</p>
                {shown.fix && (
                  <button type="button" onClick={() => setFixed(fixed.includes(shown.id) ? fixed.filter(id => id !== shown.id) : [...fixed, shown.id])} className={`min-h-touch rounded-md bg-primary px-4 text-sm text-primary-foreground ${FOCUS}`}>
                    {fixed.includes(shown.id) ? '恢复原句' : '按出处改写'}
                  </button>
                )}
              </div>
            </div>
          ) : <p className="text-sm">点句末的数字或上面任意一段，在这里看出处原文。</p>}
        </div>
      </div>
    </section>
  )
}
