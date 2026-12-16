import { Suspense, useState } from 'react'
import { ArrowLeft, ArrowRight, House, Moon, RotateCcw, Sun } from 'lucide-react'
import { CATEGORIES, categoryOf, TERM_BY_ID, TERMS } from '../craft/catalog'
import { DEMOS } from '../craft/demos'
import { useReducedMotion } from '../craft/kit'
import { termPrompt } from '../craft/recipe'
import type { Term } from '../craft/types'
import { toggleId } from '../home/living'
import { encodeState, VIEWPORTS, type AppState, type Viewport } from '../lib/url'
import { termPages } from '../term-pages'
import { copyText, type Actions } from './state'

function theme({ look, mode }: AppState) {
  const { palette, surface, density, typography } = look.dims
  return {
    'data-palette': palette, 'data-surface': surface, 'data-density': density, 'data-typo': typography,
    style: { colorScheme: mode },
    className: (mode === 'dark' ? 'dark ' : '') + 'h-full bg-background text-foreground font-[family-name:var(--typo-body)] text-[length:var(--density-text-base)] leading-[var(--density-leading)]'
  }
}

function LiveExample({ term }: { term: Term }) {
  const Demo = DEMOS[term.id]
  const reduced = useReducedMotion()
  const [replay, setReplay] = useState(0)
  return (
    <main className="mx-auto grid min-h-full max-w-[1680px] items-center gap-8 px-5 py-8 lg:grid-cols-[2fr_3fr] lg:gap-14 lg:px-12">
      <div className="min-w-0">
        <p className="font-mono text-sm text-primary">{categoryOf(term.cat).zh} · {TERMS.indexOf(term) + 1} / {TERMS.length}</p>
        <h1 className="mt-5 text-4xl font-strong leading-tight xl:text-6xl">{term.zh}</h1>
        <p className="mt-2 text-xl text-muted-foreground">{term.en}</p>
        <p className="my-7 text-lg leading-relaxed">{term.principle}</p>
        <dl className="grid gap-2 border-t border-border pt-5 text-sm">
          <dt className="font-strong">参考参数</dt>
          <dd className="rounded-md bg-muted p-3 break-words"><code>{term.params}</code></dd>
          <dt className="mt-3 font-strong">避免误用</dt>
          <dd className="leading-relaxed text-muted-foreground">{term.avoid}</dd>
        </dl>
      </div>
      <section aria-label="互动演示" className="min-w-0">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-strong">互动演示</h2>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm hover:bg-accent" onClick={() => setReplay(n => n + 1)}>
            <RotateCcw size={15} />重播
          </button>
        </div>
        <div className="lv-stage h-80! md:h-96! xl:h-128!">
          <Demo key={replay} reduced={reduced} />
        </div>
      </section>
    </main>
  )
}

export function TermShowcasePage({ state }: { state: AppState }) {
  const term = TERM_BY_ID.get(state.term)!
  const Page = termPages.get(term.id)
  return (
    <div {...theme(state)}>
      <div key={term.id} className="h-full overflow-auto">
        {Page ? (
          <Suspense fallback={<p role="status" className="p-8">正在加载 {term.zh}…</p>}>
            <Page />
          </Suspense>
        ) : <LiveExample term={term} />}
      </div>
    </div>
  )
}

interface Props {
  state: AppState
  actions: Actions
  recipe: readonly string[]
  setRecipe: (update: (ids: string[]) => string[]) => void
}

function CopyPrompt({ term }: { term: Term }) {
  const [label, setLabel] = useState('复制 Prompt')
  const copy = async () => {
    setLabel(await copyText(termPrompt(term)) ? '已复制' : '复制失败')
    setTimeout(() => setLabel('复制 Prompt'), 1600)
  }
  return <button type="button" aria-live="polite" className="h-10 rounded-md px-2 hover:bg-accent" onClick={copy}>{label}</button>
}

export function TermShowcaseView({ state, actions, recipe, setRecipe }: Props) {
  const [width, setWidth] = useState<Viewport | 'fluid'>('fluid')
  const term = TERM_BY_ID.get(state.term)!
  const picked = recipe.includes(term.id)
  const step = (delta: number) => {
    const index = (TERMS.indexOf(term) + delta + TERMS.length) % TERMS.length
    actions.patch({ term: TERMS[index].id })
  }
  const button = 'inline-flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-accent'
  return (
    <div {...theme(state)}>
      <div className="flex h-full flex-col">
        <nav aria-label="术语展厅" className="relative z-20 mx-auto my-2 flex max-w-[calc(100%-1rem)] flex-wrap items-center justify-center gap-1 rounded-xl border border-border bg-card p-1 text-sm shadow-md">
          <div className="flex min-w-0 items-center">
            <button type="button" className={button} aria-label="返回主页" onClick={() => actions.patch({ view: 'browse' })}><House size={17} /></button>
            <button type="button" className={button} aria-label="上一项" onClick={() => step(-1)}><ArrowLeft size={17} /></button>
            <select aria-label="选择术语" className="h-10 min-w-0 max-w-64 bg-card" value={term.id} onChange={e => actions.patch({ term: e.target.value })}>
              {CATEGORIES.map(c => (
                <optgroup key={c.id} label={c.zh}>
                  {TERMS.filter(t => t.cat === c.id).map(t => <option key={t.id} value={t.id}>{t.zh} · {t.en}</option>)}
                </optgroup>
              ))}
            </select>
            <button type="button" className={button} aria-label="下一项" onClick={() => step(1)}><ArrowRight size={17} /></button>
            <button type="button" className={button} aria-label={state.mode === 'dark' ? '切换到浅色' : '切换到深色'} onClick={actions.toggleMode}>
              {state.mode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
          <select aria-label="预览视口" className="h-10 bg-card px-1" value={width}
            onChange={e => setWidth(VIEWPORTS.find(v => String(v) === e.target.value) ?? 'fluid')}>
            <option value="fluid">流式全宽</option>
            {VIEWPORTS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          <CopyPrompt key={term.id} term={term} />
          <button type="button" className="h-10 rounded-md bg-primary px-3 text-primary-foreground" aria-pressed={picked}
            onClick={() => setRecipe(ids => toggleId(ids, term.id))}>{picked ? '移出配方' : '加入配方'}</button>
        </nav>
        <div className="min-h-0 flex-1 overflow-auto bg-muted">
          {width === 'fluid' ? <TermShowcasePage state={state} /> : (
            <iframe title={term.zh + '示例页'} className="mx-auto block h-full max-w-none border-0" width={width}
              src={'?' + encodeState(state) + '&termFrame=1'} />
          )}
        </div>
      </div>
    </div>
  )
}
