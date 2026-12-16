import { Suspense, useState } from 'react'
import { Copy, RotateCcw, TriangleAlert } from 'lucide-react'
import { CATEGORIES, categoryOf, TERM_BY_ID, TERMS } from '../craft/catalog'
import { DEMOS } from '../craft/demos'
import { useReducedMotion } from '../craft/kit'
import { termPrompt } from '../craft/recipe'
import type { Term } from '../craft/types'
import { toggleId } from '../home/living'
import { type AppState } from '../lib/url'
import { termPages } from '../term-pages'
import { copyText, type Actions } from './state'
import { ShowcaseShell, showcaseTheme, type EmbedProps } from './SignatureView'

function LiveExample({ term }: { term: Term }) {
  const Demo = DEMOS[term.id]
  const reduced = useReducedMotion()
  const [replay, setReplay] = useState(0)
  return (
    <main className="mx-auto grid min-h-full max-w-screen-2xl items-center gap-8 px-5 py-8 lg:grid-cols-2 lg:gap-14 lg:px-12">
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

export function TermShowcasePage({ state, floatingNav = false }: { state: AppState; floatingNav?: boolean }) {
  const term = TERM_BY_ID.get(state.term)!
  const Page = termPages.get(term.id)
  return (
    <div {...showcaseTheme(state)}>
      <div key={term.id} className={floatingNav ? 'h-full overflow-auto pt-19 max-md:pt-30' : 'h-full overflow-auto'}>
        {Page ? (
          <Suspense fallback={<p role="status" className="p-8">正在加载 {term.zh}…</p>}>
            <Page />
          </Suspense>
        ) : <LiveExample term={term} />}
      </div>
    </div>
  )
}

interface Props extends EmbedProps {
  state: AppState
  actions: Actions
  recipe: readonly string[]
  setRecipe: (update: (ids: string[]) => string[]) => void
}

function CopyButton({ label, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  const [status, setStatus] = useState('')
  const copy = async () => {
    setStatus(await copyText(value) ? '已复制' : '复制失败')
    setTimeout(() => setStatus(''), 1600)
  }
  return (
    <button type="button" aria-label={label} title={status || label} onClick={copy}
      className="inline-flex h-10 items-center justify-center gap-1 rounded-full border border-border px-3 hover:bg-accent">
      <Copy size={15} />
      <span aria-live="polite" className={compact ? 'max-lg:sr-only' : undefined}>{status || label}</span>
    </button>
  )
}

function TermInspector({ term, actions }: { term: Term; actions: Actions }) {
  return (
    <>
      <div>
        <h3 className="text-xl font-strong">{term.zh}</h3>
        <p className="text-muted-foreground">{term.en}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-primary px-3 py-1 text-primary-foreground">{categoryOf(term.cat).zh}</span>
          {term.scenes.map(scene => <span key={scene} className="rounded-full bg-muted px-3 py-1">{scene}</span>)}
        </div>
      </div>
      <section><h3 className="mb-1 font-strong">核心原理</h3><p>{term.principle}</p></section>
      <section>
        <h3 className="font-strong">参数与实现提示</h3>
        <pre className="my-2 whitespace-pre-wrap break-all rounded-xl bg-muted p-3 font-mono text-xs leading-relaxed"><code>{term.params}</code></pre>
        <div className="flex flex-wrap gap-2 text-xs">
          <CopyButton label="复制参数" value={term.params} />
          <CopyButton label="复制完整 Prompt" value={termPrompt(term)} />
        </div>
      </section>
      <section className="rounded-xl border border-destructive/50 p-3">
        <h3 className="mb-1 flex items-center gap-2 font-strong text-destructive"><TriangleAlert size={16} />忌用边界</h3>
        <p>{term.avoid}</p>
      </section>
      <section>
        <h3 className="mb-2 font-strong">同类展厅直跳</h3>
        <div className="flex flex-wrap gap-2">
          {TERMS.filter(other => other.cat === term.cat && other.id !== term.id).map(other => (
            <button type="button" key={other.id} title={other.en} className="rounded-full border border-border px-3 py-2 text-xs hover:bg-accent"
              onClick={() => actions.patch({ term: other.id })}>{other.zh}</button>
          ))}
        </div>
      </section>
    </>
  )
}

export function TermShowcaseView({ state, actions, recipe, setRecipe, ...embed }: Props) {
  const term = TERM_BY_ID.get(state.term)!
  const picked = recipe.includes(term.id)
  const step = (delta: number) => {
    const index = (TERMS.indexOf(term) + delta + TERMS.length) % TERMS.length
    actions.patch({ term: TERMS[index].id })
  }
  return (
    <ShowcaseShell {...embed} state={state} actions={actions} label="术语展厅" step={step}
      frame="termFrame" frameTitle={term.zh + '示例页'}
      picker={
        <select aria-label="选择术语" className="h-10 min-w-0 flex-1 rounded-full bg-card px-1 md:max-w-64" value={term.id} onChange={e => actions.patch({ term: e.target.value })}>
          {CATEGORIES.map(c => (
            <optgroup key={c.id} label={c.zh}>
              {TERMS.filter(t => t.cat === c.id).map(t => <option key={t.id} value={t.id}>{t.zh} · {t.en}</option>)}
            </optgroup>
          ))}
        </select>
      }
      tools={
        <>
          <CopyButton key={term.id} label="复制 Prompt" value={termPrompt(term)} compact />
          <button type="button" className="h-10 rounded-full bg-primary px-3 text-primary-foreground" aria-pressed={picked}
            onClick={() => setRecipe(ids => toggleId(ids, term.id))}>{picked ? '移出配方' : '加入配方'}</button>
        </>
      }
      inspectorTitle="术语检查器" inspector={<TermInspector term={term} actions={actions} />}>
      <TermShowcasePage state={state} floatingNav />
    </ShowcaseShell>
  )
}
