import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Crown, Download, Eye, RotateCcw, Shuffle, Star } from 'lucide-react'
import { AXES, catalog, lookOf, lookTitle, SCENE_GROUPS, sceneOf, type Look, type Mode } from '../lib/catalog'
import {
  advance, BLIND_TAGS, canAdvance, choose, createSession, currentRound, isRated, rate, results, shortlist, toggleTag,
  type BlindSession
} from '../lib/blind'
import { nearestPreset } from '../lib/distance'
import { mulberry32, newSeed, sampleDistinct } from '../lib/random'
import type { AppState } from '../lib/url'
import { cn } from '../lib/cn'
import { Segmented } from './controls'
import { Preview } from './Preview'
import { download, type Actions } from './state'

function Setup({ mode, onStart }: { mode: Mode; onStart: (s: BlindSession) => void }) {
  const [source, setSource] = useState<BlindSession['source']>('all')
  const [scenes, setScenes] = useState<string[]>(['PRO', 'DATA'])
  const [n, setN] = useState(10)
  const pool = catalog.presets.filter(p => source !== 'scene' || scenes.includes(sceneOf(p)))
  const size = source === 'random' ? n : pool.length
  const start = () => {
    const seed = newSeed()
    const looks: Look[] = source === 'random'
      ? sampleDistinct(n, [mode], mulberry32(seed)).map(dims => ({ base: nearestPreset(dims).preset.id, dims }))
      : pool.map(lookOf)
    const note = source === 'all' ? '全部 15 套基准预设' : source === 'scene'
      ? '场景：' + SCENE_GROUPS.filter(g => scenes.includes(g.id)).map(g => g.label).join('、') : `随机抽取 ${n} 套有效组合`
    onStart(createSession({ looks, seed, source, note, mode }))
  }
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 overflow-y-auto px-6 py-10 max-md:px-4 max-md:py-6">
      <div>
        <h2 className="text-xl font-strong">匿名盲选</h2>
        <p className="mt-1 text-muted-foreground">隐藏预设名与维度，只看样板页打分。每轮淘汰后半段，剩 3 套进入终选，最后揭晓真实组合。</p>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-strong">候选池</legend>
        {([['all', '全部 15 套基准预设'], ['scene', '按场景筛选基准预设'], ['random', '从 794 个有效组合中随机抽取']] as const).map(([id, label]) => (
          <label key={id} className={cn('flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 max-md:min-h-11', source === id ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-accent/60')}>
            <input type="radio" name="pool" checked={source === id} onChange={() => setSource(id)} className="size-4 accent-[var(--primary)]" />
            {label}
          </label>
        ))}
      </fieldset>
      {source === 'scene' && (
        <div className="flex flex-wrap gap-2">
          {SCENE_GROUPS.map(g => {
            const on = scenes.includes(g.id)
            const count = catalog.presets.filter(p => sceneOf(p) === g.id).length
            return (
              <button key={g.id} type="button" aria-pressed={on} onClick={() => setScenes(s => on ? s.filter(x => x !== g.id) : [...s, g.id])}
                className={cn('h-8 rounded-full border px-3 text-sm max-md:h-11', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent')}>
                {g.label} {count}
              </button>
            )
          })}
        </div>
      )}
      {source === 'random' && (
        <label className="flex items-center gap-4">
          <span className="shrink-0">抽取数量</span>
          <input type="range" min={8} max={12} value={n} onChange={e => setN(Number(e.target.value))} className="flex-1 accent-[var(--primary)]" />
          <span className="w-10 text-right font-mono">{n} 套</span>
        </label>
      )}
      <div className="flex items-center gap-3">
        <button type="button" disabled={size < 3} onClick={start}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-primary-foreground hover:bg-primary/88 disabled:opacity-40 max-md:h-11">
          <Shuffle className="size-4" />开始盲选（{size} 套）
        </button>
        {size < 3 && <span className="text-sm text-destructive">至少需要 3 套候选，再多选一个场景。</span>}
      </div>
      <p className="text-sm text-muted-foreground">样板页、视口与深浅色沿用顶栏当前设置（{mode === 'dark' ? '深色' : '浅色'}），盲选过程中保持不变，保证公平。快捷键：<kbd>←/→</kbd> 切换方案，<kbd>1–5</kbd> 打分。</p>
    </div>
  )
}

function Score({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div role="radiogroup" aria-label="评分" className="flex gap-1">
      {[1, 2, 3, 4, 5].map(v => (
        <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={`${v} 分`} onClick={() => onChange(v)}
          className={cn('inline-flex size-10 items-center justify-center rounded-md border transition-colors max-md:size-11',
            v <= value ? 'border-warning bg-warning/12 text-warning' : 'border-border text-muted-foreground hover:bg-accent')}>
          <Star className={cn('size-4', v <= value && 'fill-current')} />
        </button>
      ))}
    </div>
  )
}

function Reveal({ session, onApply, onRestart }: { session: BlindSession; onApply: (l: Look) => void; onRestart: () => void }) {
  const rows = results(session)
  const maxTags = Math.max(1, ...rows.flatMap(r => Object.values(r.tags)))
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-6 py-8 max-md:px-3 max-md:py-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="mr-auto">
            <h2 className="text-xl font-strong">揭晓</h2>
            <p className="text-sm text-muted-foreground">{session.note} · {session.rounds.length} 轮 · 种子 {session.seed}</p>
          </div>
          <button type="button" onClick={() => download('shortlist.json', JSON.stringify(shortlist(session), null, 2) + '\n', 'application/json')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/88 max-md:h-11">
            <Download className="size-4" />导出 shortlist.json
          </button>
          <button type="button" onClick={onRestart} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-accent max-md:h-11">
            <RotateCcw className="size-4" />再来一轮
          </button>
        </div>
        <div className="mt-6 overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-strong">匿名名</th><th className="px-3 py-2 font-strong">真实组合</th>
                {session.rounds.map(r => <th key={r.index} className="px-2 py-2 text-center font-strong">第 {r.index} 轮</th>)}
                <th className="px-3 py-2 text-right font-strong">均分</th><th className="px-3 py-2 font-strong">标签</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.candidate.key} className={cn('border-t border-border', r.final && 'bg-warning/8')}>
                  <td className="px-3 py-2 whitespace-nowrap">{r.final && <Crown className="mr-1 inline size-4 text-warning" />}{r.candidate.label}</td>
                  <td className="px-3 py-2">
                    <p className="font-strong">{lookTitle(r.candidate.look)}</p>
                    <p className="font-mono text-xs text-muted-foreground">{AXES.map(a => r.candidate.look.dims[a]).join(' × ')}</p>
                  </td>
                  {r.scores.map((s, i) => <td key={i} className="px-2 py-2 text-center font-mono">{s ?? <span className="text-muted-foreground">·</span>}</td>)}
                  <td className="px-3 py-2 text-right font-mono">{r.average.toFixed(2)}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(r.tags).map(([t, c]) => (
                        <span key={t} className="rounded-sm bg-muted px-1.5 text-xs" style={{ opacity: 0.55 + 0.45 * (c / maxTags) }}>{t}{c > 1 && ` ×${c}`}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-2 py-2">
                    <button type="button" onClick={() => onApply(r.candidate.look)} title="在浏览模式打开"
                      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"><Eye className="size-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function Blind({ state, actions, session, setSession, mobile }: {
  state: AppState; actions: Actions; session: BlindSession | null; setSession: (s: BlindSession | null) => void; mobile: boolean
}) {
  const [focus, setFocus] = useState(0)
  const round = session ? currentRound(session) : null
  const active = useMemo(() => session && round ? round.active.map(k => session.candidates.find(c => c.key === k)!) : [], [session, round])
  const idx = Math.min(focus, Math.max(0, active.length - 1))
  const current = active[idx]
  const rating = current && round ? round.ratings[current.key] : undefined
  const mode: Mode = session?.mode ?? (state.split ? 'light' : state.mode)

  useEffect(() => { setFocus(0) }, [session?.rounds.length])

  useEffect(() => {
    if (!session || session.stage === 'reveal' || !current) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (/^[1-5]$/.test(e.key)) setSession(rate(session, current.key, Number(e.key)))
      else if (e.key === 'ArrowLeft') { e.stopImmediatePropagation(); setFocus(i => (i - 1 + active.length) % active.length) }
      else if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); setFocus(i => (i + 1) % active.length) }
    }
    addEventListener('keydown', onKey, { capture: true })
    return () => removeEventListener('keydown', onKey, { capture: true })
  }, [session, current, active.length, setSession])

  if (!session) return <div className="flex min-h-0 flex-1 overflow-y-auto"><Setup mode={state.split ? 'light' : state.mode} onStart={setSession} /></div>
  if (session.stage === 'reveal') {
    return <Reveal session={session} onRestart={() => setSession(null)}
      onApply={look => actions.patch({ look, mode: session.mode, split: false, view: 'browse' })} />
  }

  const ratedCount = active.filter(c => isRated(round!.ratings[c.key])).length
  const ready = canAdvance(session)
  const eliminate = active.length - Math.max(3, Math.ceil(active.length / 2))
  const final = session.stage === 'final'

  const panel = current && (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-lg font-strong">{current.label}</p>
        <Score value={rating?.score ?? 0} onChange={v => setSession(rate(session, current.key, v))} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {BLIND_TAGS.map(t => {
          const on = rating?.tags.includes(t)
          return (
            <button key={t} type="button" aria-pressed={on} onClick={() => setSession(toggleTag(session, current.key, t))}
              className={cn('h-8 rounded-full border px-3 text-sm max-md:h-11', on ? 'border-foreground bg-foreground text-background' : 'border-border hover:bg-accent')}>{t}</button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-2 text-sm">
        <span className="font-strong">{final ? '终选' : `第 ${round!.index} 轮`}</span>
        <span className="text-muted-foreground">{session.note} · 已评 {ratedCount}/{active.length}</span>
        {!mobile && !final && (
          <Segmented label="切换方案" size="sm" value={current?.key ?? ''} onChange={k => setFocus(active.findIndex(c => c.key === k))}
            options={active.map(c => ({ id: c.key, label: <span className="flex items-center gap-1">{c.label.replace('方案 ', '')}{isRated(round!.ratings[c.key]) && <span className="size-1.5 rounded-full bg-success" />}</span> }))} />
        )}
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => { if (confirm('放弃当前盲选进度？')) setSession(null) }} className="h-8 rounded-md px-2 text-muted-foreground hover:bg-accent max-md:h-11">放弃</button>
          <button type="button" disabled={!ready} onClick={() => setSession(advance(session))}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-primary-foreground hover:bg-primary/88 disabled:opacity-40 max-md:h-11">
            {final ? '按评分揭晓' : `进入下一轮（淘汰 ${eliminate} 套）`}<ArrowRight className="size-4" />
          </button>
        </div>
      </div>

      {final && !mobile ? (
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-px bg-border">
          {active.map((c, i) => {
            const r = round!.ratings[c.key]
            return (
              <section key={c.key} className="flex min-h-0 min-w-0 flex-col bg-background" onFocus={() => setFocus(i)}>
                <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
                  <span className="font-strong">{c.label}</span>
                  <div className="ml-auto"><Score value={r?.score ?? 0} onChange={v => { setFocus(i); setSession(rate(session, c.key, v)) }} /></div>
                </div>
                <Preview look={c.look} mode={mode} page={state.page} vp={state.vp} group="blind-final" label={c.label} className="flex-1" />
                <button type="button" onClick={() => setSession(choose(session, c.key))}
                  className="m-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border text-sm hover:bg-accent">
                  <Crown className="size-4" />就选这一套
                </button>
              </section>
            )
          })}
        </div>
      ) : (
        <div className={cn('flex min-h-0 flex-1', mobile ? 'flex-col' : 'flex-row')}>
          {mobile && (
            <div className="shell-scroll flex shrink-0 gap-1.5 overflow-x-auto border-b border-border px-3 py-2">
              {active.map((c, i) => (
                <button key={c.key} type="button" onClick={() => setFocus(i)} aria-pressed={i === idx}
                  className={cn('flex h-11 shrink-0 items-center gap-1 rounded-md border px-3 text-sm', i === idx ? 'border-primary ring-1 ring-primary' : 'border-border')}>
                  {c.label}{isRated(round!.ratings[c.key]) && <span className="size-1.5 rounded-full bg-success" />}
                </button>
              ))}
            </div>
          )}
          {current && <Preview key={current.key} look={current.look} mode={mode} page={state.page} vp={mobile ? 'fluid' : state.vp} label={current.label} className="min-h-0 flex-1" />}
          <aside className={cn('shrink-0 border-border bg-background p-4', mobile ? 'border-t' : 'w-80 border-l')}>
            {panel}
            {final && mobile && current && (
              <button type="button" onClick={() => setSession(choose(session, current.key))}
                className="mt-3 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-border text-sm hover:bg-accent">
                <Crown className="size-4" />就选{current.label}
              </button>
            )}
            {!mobile && (
              <div className="mt-6 flex gap-2">
                <button type="button" onClick={() => setFocus((idx - 1 + active.length) % active.length)} className="h-9 flex-1 rounded-md border border-border text-sm hover:bg-accent">上一个</button>
                <button type="button" onClick={() => setFocus((idx + 1) % active.length)} className="h-9 flex-1 rounded-md border border-border text-sm hover:bg-accent">下一个</button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
