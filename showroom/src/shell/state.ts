import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { catalog, findPreset, lookOf, type Axis, type Look, type Mode } from '../lib/catalog'
import { nearestPreset } from '../lib/distance'
import { mulberry32, newSeed, randomCombo } from '../lib/random'
import { check } from '../lib/rules'
import { decodeState, defaultCells, encodeState, VIEWPORTS, type AppState } from '../lib/url'
import type { BlindSession } from '../lib/blind'

export const modesOf = (s: Pick<AppState, 'mode' | 'split'>): Mode[] => (s.split ? ['light', 'dark'] : [s.mode])

export function useAppState() {
  const [state, setState] = useState<AppState>(() => decodeState(location.search))
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    const q = encodeState(state)
    history.replaceState(null, '', q ? '?' + q : location.pathname)
  }, [state])

  const patch = useCallback((p: Partial<AppState>) => setState(s => ({ ...s, ...p })), [])

  const actions = useMemo(() => ({
    patch,
    selectPreset(id: string) {
      const p = findPreset(id)
      if (p) setState(s => ({ ...s, look: lookOf(p), mode: p.defaultMode }))
    },
    stepPreset(delta: number) {
      setState(s => {
        const i = catalog.presets.findIndex(p => p.id === s.look.base)
        const p = catalog.presets[(i + delta + catalog.presets.length) % catalog.presets.length]
        return { ...s, look: lookOf(p), mode: p.defaultMode }
      })
    },
    setDim(axis: Axis, id: string) {
      setState(s => ({ ...s, look: { base: s.look.base, dims: { ...s.look.dims, [axis]: id } } }))
    },
    setLook(look: Look, mode?: Mode) {
      setState(s => ({ ...s, look, mode: mode ?? s.mode }))
    },
    random() {
      setState(s => {
        const dims = randomCombo(modesOf(s), mulberry32(newSeed()), catalog, s.look.dims)
        return { ...s, look: { base: nearestPreset(dims).preset.id, dims } }
      })
    },
    toggleMode() { setState(s => ({ ...s, mode: s.mode === 'light' ? 'dark' : 'light', split: false })) },
    cycleViewport() {
      setState(s => ({ ...s, vp: VIEWPORTS[(VIEWPORTS.indexOf(s.vp) + 1) % VIEWPORTS.length] }))
    },
    toggleView(view: AppState['view']) {
      setState(s => {
        if (s.view === view) return { ...s, view: 'browse' }
        // 进入对比时：第 1 格为当前组合，其余格为其后的基准预设
        if (view === 'compare') return { ...s, view, cells: [s.look, ...defaultCells(4, s.look.base).slice(1)] }
        return { ...s, view }
      })
    }
  }), [patch])

  const violation = check(state.look.dims, modesOf(state))
  return { state, actions, violation }
}
export type Actions = ReturnType<typeof useAppState>['actions']

/** localStorage 持久化（JSON），读失败时回退默认值 */
export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : fallback
    } catch { return fallback }
  })
  useEffect(() => {
    try {
      if (value == null) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify(value))
    } catch { /* 存储不可用时仅保留内存态 */ }
  }, [key, value])
  return [value, setValue] as const
}

export interface Draft { id: string; name: string; look: Look; mode: Mode; createdAt: string }
export const DRAFTS_KEY = 'ui-design-hub.showroom.drafts.v1'
export const BLIND_KEY = 'ui-design-hub.showroom.blind.v1'
export type StoredBlind = BlindSession | null

const mq = typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)') : null
export function useIsMobile() {
  return useSyncExternalStore(
    cb => { mq?.addEventListener('change', cb); return () => mq?.removeEventListener('change', cb) },
    () => mq?.matches ?? false,
    () => false)
}

export function download(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text })
    ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.append(ta); ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
