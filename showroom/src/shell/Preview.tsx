import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Look, Mode } from '../lib/catalog'
import type { FromFrame, ToFrame } from '../lib/protocol'
import { frameQuery, VIEWPORT_HEIGHT, type Page, type Viewport } from '../lib/url'
import { cn } from '../lib/cn'

const FRAME_URL = import.meta.env.BASE_URL + 'frame.html'
const groups = new Map<string, Set<HTMLIFrameElement>>()

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // 先同步测一次：后台标签页不派发 ResizeObserver 回调
    const r = el.getBoundingClientRect()
    setSize({ w: r.width, h: r.height })
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

/**
 * 样板页 iframe：宽度真实设置为视口宽度（媒体查询真实生效），放不下时整体等比缩放。
 * 主题切换通过 postMessage 只改 iframe 内 <html> 的 data-* / .dark，不重新加载。
 */
export function Preview({ look, mode, page, vp, label, group, onApplied, className }: {
  look: Look; mode: Mode; page: Page; vp: Viewport | 'fluid'; label: string
  group?: string; onApplied?: (ms: number) => void; className?: string
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [box, size] = useSize<HTMLDivElement>()
  const [ready, setReady] = useState(false)
  const latest = useRef({ look, mode, page, onApplied })
  latest.current = { look, mode, page, onApplied }
  // 首次加载地址只取挂载时的主题，后续切换全部走消息
  const src = useMemo(() => FRAME_URL + '?' + frameQuery(look, mode, page), [])

  useEffect(() => {
    const onMessage = (e: MessageEvent<FromFrame>) => {
      const win = frame.current?.contentWindow
      if (!win || e.source !== win || e.origin !== location.origin) return
      const msg = e.data
      if (msg.type === 'hub:ready') setReady(true)
      else if (msg.type === 'hub:applied') latest.current.onApplied?.(msg.ms)
      else if (msg.type === 'hub:scroll' && group) {
        for (const other of groups.get(group) ?? []) {
          if (other !== frame.current) other.contentWindow?.postMessage({ type: 'hub:scrollTo', ratio: msg.ratio } satisfies ToFrame, location.origin)
        }
      } else if (msg.type === 'hub:key') {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: msg.key, shiftKey: msg.shift }))
      }
    }
    addEventListener('message', onMessage)
    return () => removeEventListener('message', onMessage)
  }, [group])

  useEffect(() => {
    const el = frame.current
    if (!group || !el) return
    const set = groups.get(group) ?? new Set()
    groups.set(group, set.add(el))
    return () => { set.delete(el) }
  }, [group])

  useEffect(() => {
    if (!ready) return
    const msg: ToFrame = { type: 'hub:theme', dims: look.dims, mode, page, t: performance.now() }
    frame.current?.contentWindow?.postMessage(msg, location.origin)
  }, [ready, look.dims, mode, page])

  const fluid = vp === 'fluid'
  const width = fluid ? size.w : vp
  const scale = fluid || !size.w ? 1 : Math.min(1, size.w / vp)
  const height = fluid ? size.h : Math.max(size.h / scale, size.h ? 0 : VIEWPORT_HEIGHT[vp])

  return (
    <div ref={box} className={cn('relative min-h-0 min-w-0 overflow-hidden', className)}>
      <div className="absolute top-0 left-1/2 origin-top -translate-x-1/2" style={{ width: width * scale, height: size.h }}>
        <iframe
          ref={frame}
          title={label}
          src={src}
          className={cn('block origin-top-left border-0 bg-background', ready ? 'opacity-100' : 'opacity-0')}
          style={{ width, height, transform: `scale(${scale})` }}
        />
      </div>
      {!fluid && scale < 1 && (
        <span className="pointer-events-none absolute right-2 bottom-2 rounded-sm bg-foreground/75 px-1.5 py-0.5 text-xs text-background">
          {vp}px · {Math.round(scale * 100)}%
        </span>
      )}
    </div>
  )
}
