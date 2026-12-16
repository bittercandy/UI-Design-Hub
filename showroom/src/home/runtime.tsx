// 活体主页运行时：一个根容器上的滚动 / 指针 / 点击委托，驱动 data-fx-* 中需要 JS 的效果。
// 只写 CSS 变量与少量临时节点，不触发 React 重渲染。
import { useEffect, useRef, type RefObject } from 'react'
import { readVar } from '../craft/kit'

type Fx = ReadonlySet<string>

/** 滚动变量、灵动岛状态、滚动显现观察器 */
function useScrollVars(root: RefObject<HTMLElement | null>, fx: Fx) {
  const revealOn = fx.has('scroll-reveal')
  useEffect(() => {
    const el = root.current
    if (!el) return
    let raf = 0
    const apply = () => {
      raf = 0
      const max = el.scrollHeight - el.clientHeight
      el.style.setProperty('--lv-sy', String(Math.round(el.scrollTop)))
      el.style.setProperty('--lv-progress', max > 0 ? (el.scrollTop / max).toFixed(4) : '0')
      el.toggleAttribute('data-scrolled', el.scrollTop > 80)
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(apply) }
    apply()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [root])

  // 每次开启“滚动显现”都重新观察：视口外的区块滚入时播放显现
  useEffect(() => {
    const el = root.current
    if (!el) return
    const items = [...el.querySelectorAll<HTMLElement>('.lv-reveal')]
    // 开启时只重置视口外的区块：视口内正在看的区块保持显示，不会突然消失再从下方弹回
    if (revealOn) {
      const vp = el.getBoundingClientRect()
      items.forEach(i => {
        const r = i.getBoundingClientRect()
        if (r.bottom <= vp.top || r.top >= vp.bottom) i.removeAttribute('data-in')
        else i.setAttribute('data-in', '')
      })
    }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) (e.target as HTMLElement).setAttribute('data-in', '')
    }, { root: el, threshold: 0.08 })
    // 等一帧让“隐藏”状态先生效，过渡才能播放
    const id = requestAnimationFrame(() => items.forEach(i => io.observe(i)))
    return () => { cancelAnimationFrame(id); io.disconnect() }
  }, [root, revealOn])
}

/** 指针委托：聚光灯坐标、3D 倾斜、磁性按钮、光标渐变 */
function usePointerVars(root: RefObject<HTMLElement | null>, fx: Fx, reduced: boolean) {
  const live = useRef(fx)
  live.current = fx
  useEffect(() => {
    const el = root.current
    if (!el) return
    let card: HTMLElement | null = null
    let magnet: HTMLElement | null = null
    const resetCard = () => { if (card) { card.style.removeProperty('--lv-rx'); card.style.removeProperty('--lv-ry') } card = null }
    const resetMagnet = () => { if (magnet) { magnet.style.removeProperty('--lv-bx'); magnet.style.removeProperty('--lv-by') } magnet = null }
    const onMove = (e: PointerEvent) => {
      const f = live.current
      if (f.has('cursor-gradient')) {
        el.style.setProperty('--lv-cx', `${e.clientX}px`)
        el.style.setProperty('--lv-cy', `${e.clientY}px`)
      }
      const t = e.target as Element | null
      const c = t?.closest?.<HTMLElement>('.lv-card') ?? null
      if (c !== card) resetCard()
      if (c) {
        card = c
        const r = c.getBoundingClientRect()
        const x = e.clientX - r.left, y = e.clientY - r.top
        c.style.setProperty('--lv-mx', `${x}px`)
        c.style.setProperty('--lv-my', `${y}px`)
        if (f.has('tilt') && !reduced && !c.classList.contains('lv-lite')) {
          c.style.setProperty('--lv-rx', `${((0.5 - y / r.height) * 12).toFixed(2)}deg`)
          c.style.setProperty('--lv-ry', `${((x / r.width - 0.5) * 14).toFixed(2)}deg`)
        }
      }
      const m = t?.closest?.<HTMLElement>(f.has('magnetic') ? '.lv-btn, .lv-magnet' : '.lv-magnet') ?? null
      if (m !== magnet) resetMagnet()
      if (m && !reduced && e.pointerType === 'mouse') {
        magnet = m
        const r = m.getBoundingClientRect()
        const k = f.has('magnetic') ? 0.42 : 0.22
        m.style.setProperty('--lv-bx', `${((e.clientX - r.left - r.width / 2) * k).toFixed(1)}px`)
        m.style.setProperty('--lv-by', `${((e.clientY - r.top - r.height / 2) * k).toFixed(1)}px`)
      }
    }
    const onLeave = () => { resetCard(); resetMagnet() }
    el.addEventListener('pointermove', onMove, { passive: true })
    el.addEventListener('pointerleave', onLeave)
    return () => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave) }
  }, [root, reduced])
}

/** 点击委托：涟漪 / 冲击帧 / 顿帧 */
function useClickFx(root: RefObject<HTMLElement | null>, impact: RefObject<HTMLDivElement | null>, fx: Fx, reduced: boolean) {
  const live = useRef(fx)
  live.current = fx
  useEffect(() => {
    const el = root.current
    if (!el) return
    const onDown = (e: PointerEvent) => {
      const f = live.current
      const t = (e.target as Element | null)?.closest?.<HTMLElement>('.lv-btn, .lv-card')
      if (!t || reduced) return
      if (f.has('ripple')) {
        const r = t.getBoundingClientRect()
        const s = document.createElement('span')
        s.className = 'lv-ripple'
        s.style.left = `${e.clientX - r.left}px`
        s.style.top = `${e.clientY - r.top}px`
        if (getComputedStyle(t).position === 'static') t.style.position = 'relative'
        t.append(s)
        setTimeout(() => s.remove(), 700)
      }
      if (f.has('impact')) fireImpact(impact.current, e.clientX, e.clientY)
      if (f.has('hitstop')) fireHitstop(t)
    }
    el.addEventListener('pointerdown', onDown)
    return () => el.removeEventListener('pointerdown', onDown)
  }, [root, impact, reduced])
}

export function fireImpact(layer: HTMLElement | null, x: number, y: number) {
  if (!layer) return
  layer.style.setProperty('--lv-ix', `${x}px`)
  layer.style.setProperty('--lv-iy', `${y}px`)
  layer.classList.remove('is-on')
  void layer.offsetWidth
  layer.classList.add('is-on')
}

export function fireHitstop(target: HTMLElement | null) {
  if (!target) return
  target.classList.remove('lv-hitstop')
  void target.offsetWidth
  target.classList.add('lv-hitstop')
  setTimeout(() => target.classList.remove('lv-hitstop'), 320)
}

export function useLivingRuntime(root: RefObject<HTMLElement | null>, impact: RefObject<HTMLDivElement | null>, fx: Fx, reduced: boolean) {
  useScrollVars(root, fx)
  usePointerVars(root, fx, reduced)
  useClickFx(root, impact, fx, reduced)
}

/** 光标层：光标轨迹 / 粒子拖尾（Canvas）与自定义光标（DOM） */
export function PointerLayer({ root, mode, reduced }: { root: RefObject<HTMLElement | null>; mode: 'cursor-trail' | 'particles' | 'custom-cursor' | null; reduced: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = root.current
    if (!host || !mode || reduced) return
    const pts: { x: number; y: number; vx: number; vy: number; life: number; hue: number }[] = []
    let px = -100, py = -100, rx = -100, ry = -100, raf = 0, color = '', color2 = ''
    const cv = canvas.current
    const ctx = cv?.getContext('2d') ?? null
    const fit = () => {
      if (!cv) return
      const dpr = Math.min(2, devicePixelRatio || 1)
      cv.width = innerWidth * dpr; cv.height = innerHeight * dpr
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const readColors = () => { color = readVar(host, '--primary'); color2 = readVar(host, '--brand') }
    fit(); readColors()
    const colorTimer = setInterval(readColors, 500)
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      px = e.clientX; py = e.clientY
      if (mode === 'particles') {
        for (let i = 0; i < 3; i++) pts.push({ x: px, y: py, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.5) * 2.4 - 0.6, life: 1, hue: Math.random() })
      } else if (mode === 'cursor-trail') pts.push({ x: px, y: py, vx: 0, vy: 0, life: 1, hue: 0 })
      if (ring.current) ring.current.toggleAttribute('data-hot', !!(e.target as Element)?.closest?.('button, a, [role="button"], input'))
    }
    const tick = () => {
      if (mode === 'custom-cursor') {
        rx += (px - rx) * 0.2; ry += (py - ry) * 0.2
        if (ring.current) ring.current.style.transform = `translate(${rx}px, ${ry}px)`
        if (dot.current) dot.current.style.transform = `translate(${px}px, ${py}px)`
      } else if (ctx && cv) {
        ctx.clearRect(0, 0, innerWidth, innerHeight)
        if (mode === 'cursor-trail') {
          for (let i = pts.length - 1; i >= 0; i--) { pts[i].life -= 0.045; if (pts[i].life <= 0) pts.splice(i, 1) }
          if (pts.length > 1) {
            ctx.lineCap = 'round'; ctx.lineJoin = 'round'
            for (let i = 1; i < pts.length; i++) {
              ctx.strokeStyle = color; ctx.globalAlpha = pts[i].life * 0.9; ctx.lineWidth = 2 + pts[i].life * 8
              ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke()
            }
          }
        } else {
          for (let i = pts.length - 1; i >= 0; i--) {
            const p = pts[i]
            p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.life -= 0.022
            if (p.life <= 0) { pts.splice(i, 1); continue }
            ctx.globalAlpha = p.life; ctx.fillStyle = p.hue > 0.5 ? color : color2
            ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.life * 3, 0, Math.PI * 2); ctx.fill()
          }
          if (pts.length > 400) pts.splice(0, pts.length - 400)
        }
        ctx.globalAlpha = 1
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    host.addEventListener('pointermove', onMove, { passive: true })
    addEventListener('resize', fit)
    return () => { cancelAnimationFrame(raf); clearInterval(colorTimer); host.removeEventListener('pointermove', onMove); removeEventListener('resize', fit) }
  }, [root, mode, reduced])

  if (!mode || reduced) return null
  if (mode === 'custom-cursor') {
    return (
      <>
        <div ref={ring} aria-hidden className="lv-cursor lv-cursor-ring" />
        <div ref={dot} aria-hidden className="lv-cursor lv-cursor-dot" />
      </>
    )
  }
  return <canvas ref={canvas} aria-hidden className="lv-trail" style={{ width: '100vw', height: '100vh' }} />
}
