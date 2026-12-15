import type { Dims, Mode } from './catalog'
import type { Page } from './url'

/** 外壳 ⇄ 样板页 iframe 的消息协议（同源 postMessage） */
export type ToFrame =
  | { type: 'hub:theme'; dims: Dims; mode: Mode; page: Page; t: number }
  | { type: 'hub:scrollTo'; ratio: number }
export type FromFrame =
  | { type: 'hub:ready' }
  | { type: 'hub:applied'; ms: number }
  | { type: 'hub:scroll'; ratio: number }
  | { type: 'hub:key'; key: string; shift: boolean }

/** 只改 <html> 上的 data-* 与 .dark：零重建 */
export function applyTheme(el: HTMLElement, dims: Dims, mode: Mode) {
  el.dataset.palette = dims.palette
  el.dataset.surface = dims.surface
  el.dataset.density = dims.density
  el.dataset.typo = dims.typography
  el.classList.toggle('dark', mode === 'dark')
  el.style.colorScheme = mode
}
