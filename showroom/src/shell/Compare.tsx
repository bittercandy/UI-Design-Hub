import { useEffect, useState } from 'react'
import { Check, CircleAlert, Copy, Dices } from 'lucide-react'
import { AXES, AXIS_LABEL, catalog, findPreset, isCustom, lookOf, lookTitle, option, sameDims, type Axis, type Catalog, type Look, type Mode } from '../lib/catalog'
import { dimDiff, nearestPreset, nearestPresets } from '../lib/distance'
import { mulberry32, newSeed, randomCombo, shuffle } from '../lib/random'
import { check, validCombos } from '../lib/rules'
import { encodeLook, type AppState } from '../lib/url'
import { cn } from '../lib/cn'
import { Segmented } from './controls'
import { Preview } from './Preview'
import { copyText, modesOf, type Actions } from './state'

const CURRENT = '__current__'
const DIFF_LABEL: Record<Axis, string> = {
  palette: '配色', surface: '表面', density: '密度', typography: '排版'
}

export function diffAxes(baseLook: Look, targetLook: Look) {
  return dimDiff(baseLook.dims, targetLook.dims)
}

export function randomizeCells(state: AppState, grid: 2 | 4, seed: number) {
  const pool = shuffle(validCombos(modesOf(state)), mulberry32(seed))
  const cells = [...state.cells]
  // 优先与基准和已抽出的每格相差至少两维，候选不足时再放宽到一维。
  for (let i = 1; i < grid; i++) {
    const picked = cells.slice(0, i)
    const choose = (min: number) => pool.find(d =>
      !sameDims(d, state.cells[i].dims) && picked.every(p => dimDiff(p.dims, d).length >= min))
    const dims = choose(2) ?? choose(1) ?? pool[0]
    if (dims) cells[i] = { base: nearestPreset(dims).preset.id, dims }
  }
  return cells
}

export const QUICK_PICKS = [
  { id: 'nearest', label: '最近似预设', hint: '与基准相差维度最少的预设，适合细看单点差别' },
  { id: 'farthest', label: '反差最大预设', hint: '与基准相差维度最多的预设，适合拉开方向' },
  { id: 'same-palette', label: '同色板不同表面', hint: '保留基准色板、换一种表面的预设，适合单看材质' }
] as const
export type QuickPickId = (typeof QUICK_PICKS)[number]['id']
export interface QuickPick {
  look: Look
  diff: Axis[]
  /** 预设库里没有同色板异表面的预设时：先退到只换表面的合法组合，再退到最近似预设 */
  fallback?: 'surface-only' | 'nearest'
}

/**
 * 相对基准挑一个对比项。与基准四维完全相同的预设不参与；
 * 距离并列时优先选 taken（其余可见格）里没有的，再按预设库顺序。
 */
export function quickPick(id: QuickPickId, base: Look, { taken = [], modes = ['light'], cat = catalog }: {
  taken?: readonly Look[]; modes?: readonly Mode[]; cat?: Catalog
} = {}): QuickPick | undefined {
  const ranked = nearestPresets(base.dims, cat).filter(r => r.diff.length > 0)
  const pick = (list: typeof ranked, distance = list[0]?.diff.length): QuickPick | undefined => {
    const ties = list.filter(r => r.diff.length === distance)
    const hit = ties.find(r => !taken.some(t => sameDims(t.dims, r.preset.dims))) ?? ties[0]
    return hit && { look: lookOf(hit.preset), diff: hit.diff }
  }
  if (id === 'nearest') return pick(ranked)
  if (id === 'farthest') return pick(ranked, ranked.at(-1)?.diff.length)

  const sibling = pick(ranked.filter(r => !r.diff.includes('palette') && r.diff.includes('surface')))
  if (sibling) return sibling
  const surface = cat.dimensions.surface.find(o =>
    o.id !== base.dims.surface && !check({ ...base.dims, surface: o.id }, modes, cat))
  if (surface) {
    return { look: { base: base.base, dims: { ...base.dims, surface: surface.id } }, diff: ['surface'], fallback: 'surface-only' }
  }
  const nearest = pick(ranked)
  return nearest && { ...nearest, fallback: 'nearest' }
}

const MODE_CN: Record<Mode, string> = { light: '浅色', dark: '深色' }
const mdCell = (text: string) => text.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ')

/** 对比报告（Markdown）：looks[0] 为基准，只列传入的格子 */
export function formatCompareMarkdown(looks: readonly Look[], mode: Mode, cat: Catalog = catalog) {
  const [base, ...rest] = looks
  if (!base) return ''
  const value = (look: Look, axis: Axis) => {
    const name = option(axis, look.dims[axis], cat)?.name
    return `\`${look.dims[axis]}\`${name ? ` ${name}` : ''}`
  }
  const title = (look: Look) => (isCustom(look, cat) ? '自定义：' : '') + lookTitle(look, cat)
  const names = (axes: Axis[]) => axes.map(axis => AXIS_LABEL[axis]).join('、')
  const row = (cells: string[]) => `| ${cells.map(mdCell).join(' | ')} |`
  const head = ['槽位', 'Preset', ...AXES.map(axis => AXIS_LABEL[axis]), 'Mode', '与基准的差异']
  return [
    `## 预设对比报告：以 ${title(base)} 为基准`,
    '',
    row(head),
    row(head.map(() => '---')),
    ...looks.map((look, i) => {
      const diff = diffAxes(base, look)
      return row([`第 ${i + 1} 格`, title(look), ...AXES.map(axis => value(look, axis)), MODE_CN[mode],
        i === 0 ? '基准' : diff.length ? `${diff.length}/${AXES.length}：${names(diff)}` : '同基准'])
    }),
    '',
    '### 差异维度汇总',
    '',
    ...rest.map((look, i) => {
      const diff = diffAxes(base, look)
      return `- 第 ${i + 2} 格 ${title(look)}：` + (diff.length
        ? `相差 ${diff.length} 维。${diff.map(axis => `${AXIS_LABEL[axis]} ${value(base, axis)} → ${value(look, axis)}`).join('；')}`
        : '四维与基准一致')
    }),
    ''
  ].join('\n')
}

export interface Feedback { kind: 'pick' | 'copy'; ok: boolean; text: string }

export async function copyReport(text: string, onDone: (feedback: Feedback) => void) {
  const ok = await copyText(text).catch(() => false)
  onDone({ kind: 'copy', ok, text: ok ? '已复制对比报告' : '复制失败，请检查浏览器剪贴板权限后重试' })
}

const TOOL = 'rounded-md border border-border transition-colors hover:bg-accent motion-reduce:transition-none max-md:h-11 max-md:flex-1'

export function CopyReportButton({ feedback, onCopy }: { feedback: Feedback | null; onCopy: () => void }) {
  const result = feedback?.kind === 'copy' ? feedback : null
  const Icon = !result ? Copy : result.ok ? Check : CircleAlert
  return (
    <button type="button" title="复制当前可见各格的 Markdown 对比表与差异汇总" onClick={onCopy}
      className={cn(TOOL, 'inline-flex h-8 items-center justify-center gap-1.5 px-3 whitespace-nowrap max-md:px-2')}>
      <Icon aria-hidden="true" className={cn('size-4 shrink-0', result && (result.ok ? 'text-success' : 'text-destructive'))} />
      {result ? <span>{result.ok ? '已复制' : '复制失败'}</span>
        : <span>复制<span className="max-md:hidden">对比</span>报告<span className="max-md:hidden">（Markdown）</span></span>}
    </button>
  )
}

export function Compare({ state, actions, mobile }: { state: AppState; actions: Actions; mobile: boolean }) {
  const grid = mobile ? 2 : state.grid
  const cells = state.cells.slice(0, grid)
  const modes = modesOf(state)
  const setCell = (i: number, look: Look) => actions.patch({ cells: state.cells.map((c, j) => (j === i ? look : c)) })
  const mode = state.split ? 'light' : state.mode
  const [slot, setSlot] = useState(1)
  const target = Math.min(slot, grid - 1)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  useEffect(() => {
    if (!feedback) return
    const id = setTimeout(() => setFeedback(null), 2400)
    return () => clearTimeout(id)
  }, [feedback])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-2 text-sm">
        {!mobile && <Segmented label="宫格" size="sm" value={state.grid} onChange={g => actions.patch({ grid: g })}
          options={[{ id: 2, label: '2 宫格' }, { id: 4, label: '4 宫格' }]} />}
        <div className="flex gap-2 max-md:flex-1">
          <button type="button" title="保留第 1 格，随机更换其余可见组合"
            onClick={() => actions.patch({ cells: randomizeCells(state, grid, newSeed()) })}
            className="h-8 rounded-md border border-border px-3 hover:bg-accent max-md:h-11 max-md:flex-1">全部随机</button>
          <button type="button" title="将所有格重置为当前浏览组合"
            onClick={() => actions.patch({ cells: state.cells.map(() => state.look) })}
            className="h-8 rounded-md border border-border px-3 hover:bg-accent max-md:h-11 max-md:flex-1">对齐基准</button>
          <CopyReportButton feedback={feedback} onCopy={() => copyReport(formatCompareMarkdown(cells, mode), setFeedback)} />
        </div>
        <span className="text-xs text-muted-foreground max-md:hidden">随机保留第 1 格，点击对齐可将所有格恢复为当前浏览组合。</span>
        <p role="status" aria-live="polite" className="sr-only">{feedback?.text}</p>
      </div>
      <div role="group" aria-label="智能挑选对比项"
        className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-background px-4 py-2 text-sm">
        <span className="max-md:hidden">智能挑选</span>
        {grid === 4 && <Segmented label="填入哪一格" size="sm" value={target} onChange={setSlot}
          options={[1, 2, 3].map(i => ({ id: i, label: `第 ${i + 1} 格` }))} />}
        <div className="flex flex-wrap gap-2 max-md:w-full max-md:flex-nowrap">
          {QUICK_PICKS.map(({ id, label, hint }) => {
            const pick = quickPick(id, cells[0], { taken: cells.filter((_, i) => i > 0 && i !== target), modes })
            const filled = !!pick && sameDims(pick.look.dims, cells[target].dims)
            const name = !pick ? '暂无可选' : pick.fallback === 'surface-only'
              ? `仅换${option('surface', pick.look.dims.surface)?.name ?? pick.look.dims.surface}` : pick.look.base
            const note = pick?.fallback === 'surface-only' ? '预设库没有同色板的其他表面，改为只替换基准的表面'
              : pick?.fallback === 'nearest' ? '没有可用的同色板组合，改为推荐最近似预设' : hint
            return (
              <button key={id} type="button" disabled={!pick}
                title={pick ? `${note}。${filled ? '已在' : '填入'}第 ${target + 1} 格：${lookTitle(pick.look)}` : '预设库中没有与基准不同的预设'}
                onClick={() => {
                  if (!pick) return
                  setCell(target, pick.look)
                  setFeedback({ kind: 'pick', ok: true, text: `第 ${target + 1} 格已填入${pick.fallback ? '回退推荐' : label}：${lookTitle(pick.look)}，与基准相差 ${pick.diff.length} 维` })
                }}
                className={cn(TOOL, 'inline-flex h-8 min-w-0 items-center gap-1.5 px-3 whitespace-nowrap disabled:opacity-40 max-md:flex-col max-md:justify-center max-md:gap-0 max-md:px-1 max-md:text-xs',
                  filled && 'bg-primary/10 text-primary')}>
                <span>{label}</span>
                <span className={cn('inline-flex items-center gap-1 text-xs', !filled && 'text-muted-foreground')}>
                  {filled && <Check aria-hidden="true" className="size-3 shrink-0" />}
                  <span>{name}{pick && pick.fallback !== 'surface-only' &&
                    <span className={filled ? 'max-md:hidden' : undefined}>，差 {pick.diff.length} 维</span>}</span>
                </span>
              </button>
            )
          })}
        </div>
        <span className="text-xs text-muted-foreground max-md:hidden">以第 1 格为基准，点击填入第 {target + 1} 格；差几维指配色、表面、密度、排版中有几项不同。</span>
      </div>
      <div className={cn('grid min-h-0 flex-1 gap-px bg-border',
        mobile ? 'grid-rows-2' : grid === 2 ? 'grid-cols-2' : 'grid-cols-2 grid-rows-2')}>
        {cells.map((look, i) => {
          const diff = diffAxes(cells[0], look)
          const broken = check(look.dims, modes)
          const exact = !isCustom(look)
          const sameAsCurrent = encodeLook(look) === encodeLook(state.look)
          return (
            <section key={i} className="flex min-h-0 min-w-0 flex-col bg-background">
              <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-3 py-1.5">
                <div className="flex max-xl:w-full">
                  <span title={diff.length ? diff.map(axis => AXIS_LABEL[axis]).join(' · ') : undefined}
                    className={cn('rounded-md px-2 py-0.5 text-xs', i === 0 ? 'bg-primary/10 text-primary'
                      : diff.length ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-muted-foreground')}>
                    {i === 0 ? '基准' : diff.length ? `差异：${diff.map(axis => DIFF_LABEL[axis]).join(' · ')}` : '同基准'}
                  </span>
                </div>
                <label className="sr-only" htmlFor={`cell-${i}`}>第 {i + 1} 格组合</label>
                <select id={`cell-${i}`} value={sameAsCurrent && !exact ? CURRENT : exact ? look.base : CURRENT}
                  onChange={e => {
                    if (e.target.value === CURRENT) setCell(i, state.look)
                    else { const p = findPreset(e.target.value); if (p) setCell(i, lookOf(p)) }
                  }}
                  className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm max-md:h-11">
                  <option value={CURRENT}>{exact ? '使用当前浏览组合' : `自定义：${lookTitle(look)}`}</option>
                  {catalog.presets.map(p => <option key={p.id} value={p.id}>{p.id} {p.name}</option>)}
                </select>
                <button type="button" title="换成随机合法组合" aria-label={`第 ${i + 1} 格换成随机合法组合`}
                  onClick={() => { const dims = randomCombo(modes, mulberry32(newSeed())); setCell(i, { base: nearestPreset(dims).preset.id, dims }) }}
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border hover:bg-accent max-md:h-11 max-md:w-11">
                  <Dices className="size-4" />
                </button>
                <button type="button" onClick={() => actions.patch({ look, view: 'browse' })}
                  className="h-8 shrink-0 rounded-md px-2 text-sm text-primary hover:bg-accent max-md:h-11">在浏览中打开</button>
              </div>
              {broken && <p className="bg-destructive/8 px-3 py-1 text-xs text-destructive">该组合在{broken.mode === 'light' ? '浅色' : '深色'}下违反 {broken.rule.id}：{broken.rule.reason}</p>}
              <Preview look={look} mode={mode} page={state.page} vp={mobile ? 'fluid' : state.vp} group="compare"
                label={`对比第 ${i + 1} 格：${lookTitle(look)}`} className="flex-1" />
            </section>
          )
        })}
      </div>
    </div>
  )
}
