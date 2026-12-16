// Craft Lab 共享工具：所有 Demo 文件只从这里取 hooks，避免各自重复实现。
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'

const rmq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

/** 是否开启“减少动态效果” */
export function useReducedMotion() {
  return useSyncExternalStore(
    cb => { rmq?.addEventListener('change', cb); return () => rmq?.removeEventListener('change', cb) },
    () => rmq?.matches ?? false,
    () => false)
}

/** 元素是否进入可视区域（root 可指定为卡片内的滚动容器） */
export function useInView<T extends Element>(ref: RefObject<T | null>, opts: { root?: RefObject<Element | null>; threshold?: number; once?: boolean } = {}) {
  const [inView, setInView] = useState(false)
  const { root, threshold = 0.2, once = false } = opts
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setInView(true); if (once) io.disconnect() }
      else if (!once) setInView(false)
    }, { root: root?.current ?? null, threshold })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, root, threshold, once])
  return inView
}

/** requestAnimationFrame 循环；active=false 时暂停。回调参数为距上一帧的毫秒数 */
export function useRaf(cb: (dt: number, t: number) => void, active = true) {
  const saved = useRef(cb)
  saved.current = cb
  useEffect(() => {
    if (!active) return
    let id = 0, last = performance.now()
    const loop = (t: number) => { saved.current(Math.min(64, t - last), t); last = t; id = requestAnimationFrame(loop) }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [active])
}

/** 读取元素上的 CSS 变量的计算值（Canvas/WAAPI 需要真实颜色时用；随主题切换重新读取） */
export function readVar(el: Element | null, name: string, fallback = 'currentColor') {
  if (!el) return fallback
  const v = getComputedStyle(el).getPropertyValue(name).trim()
  return v || fallback
}

/** 指针在元素内的相对坐标（0~1），离开时回到 null */
export function usePointer<T extends HTMLElement>(ref: RefObject<T | null>) {
  const [p, setP] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      setP({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height })
    }
    const leave = () => setP(null)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) }
  }, [ref])
  return p
}

/** 简单弹簧积分器（半隐式欧拉），返回下一状态；Demo 自行驱动 */
export function springStep(x: number, v: number, target: number, dt: number, stiffness = 380, damping = 28, mass = 1) {
  const a = (-stiffness * (x - target) - damping * v) / mass
  const nv = v + a * (dt / 1000)
  return [x + nv * (dt / 1000), nv] as const
}
