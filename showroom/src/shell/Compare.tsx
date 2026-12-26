import { Dices } from 'lucide-react'
import { AXIS_LABEL, catalog, findPreset, isCustom, lookOf, lookTitle, sameDims, type Axis, type Look } from '../lib/catalog'
import { dimDiff, nearestPreset } from '../lib/distance'
import { mulberry32, newSeed, randomCombo, shuffle } from '../lib/random'
import { check, validCombos } from '../lib/rules'
import { encodeLook, type AppState } from '../lib/url'
import { cn } from '../lib/cn'
import { Segmented } from './controls'
import { Preview } from './Preview'
import { modesOf, type Actions } from './state'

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

export function Compare({ state, actions, mobile }: { state: AppState; actions: Actions; mobile: boolean }) {
  const grid = mobile ? 2 : state.grid
  const cells = state.cells.slice(0, grid)
  const modes = modesOf(state)
  const setCell = (i: number, look: Look) => actions.patch({ cells: state.cells.map((c, j) => (j === i ? look : c)) })
  const mode = state.split ? 'light' : state.mode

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
        </div>
        <span className="text-xs text-muted-foreground max-md:hidden">随机保留第 1 格，点击对齐可将所有格恢复为当前浏览组合。</span>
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
                      : diff.length ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground')}>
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
