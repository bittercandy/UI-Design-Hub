import { Dices } from 'lucide-react'
import { catalog, findPreset, isCustom, lookOf, lookTitle, type Look } from '../lib/catalog'
import { nearestPreset } from '../lib/distance'
import { mulberry32, newSeed, randomCombo } from '../lib/random'
import { check } from '../lib/rules'
import { encodeLook, type AppState } from '../lib/url'
import { cn } from '../lib/cn'
import { Segmented } from './controls'
import { Preview } from './Preview'
import { modesOf, type Actions } from './state'

const CURRENT = '__current__'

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
        <span className="text-muted-foreground">每格独立选择预设或自定义组合；样板页、视口与深浅色同步，滚动联动。</span>
      </div>
      <div className={cn('grid min-h-0 flex-1 gap-px bg-border',
        mobile ? 'grid-rows-2' : grid === 2 ? 'grid-cols-2' : 'grid-cols-2 grid-rows-2')}>
        {cells.map((look, i) => {
          const broken = check(look.dims, modes)
          const exact = !isCustom(look)
          const sameAsCurrent = encodeLook(look) === encodeLook(state.look)
          return (
            <section key={i} className="flex min-h-0 min-w-0 flex-col bg-background">
              <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-1.5">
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
                  className="inline-flex size-8 items-center justify-center rounded-md border border-border hover:bg-accent max-md:size-11">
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
