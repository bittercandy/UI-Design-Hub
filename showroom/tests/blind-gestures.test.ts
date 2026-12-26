import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { advance, createSession, currentRound, isRated, rate, shortlist, toggleTag, type BlindSession } from '../src/lib/blind'
import { catalog, lookOf } from '../src/lib/catalog'
import { mulberry32 } from '../src/lib/random'
import { decodeState } from '../src/lib/url'
import {
  Blind, blindKey, dragTransform, exitTransform, judgeSwipe, nextUnrated, Stamp, swipeThreshold, undoEntry, undoScore, VERDICTS,
  type UndoEntry, type Verdict
} from '../src/shell/Blind'
import type { Actions } from '../src/shell/state'

const size = { w: 351, h: 320 }
const limit = swipeThreshold(size)
const make = (n = 6) => createSession({
  looks: catalog.presets.slice(0, n).map(lookOf), seed: 7, source: 'all', note: '测试', mode: 'light', now: '2026-12-26T00:00:00Z'
})
const actions = new Proxy({}, { get: () => vi.fn() }) as Actions
const render = (session: BlindSession | null, mobile: boolean) =>
  renderToStaticMarkup(createElement(Blind, { state: decodeState('?view=blind'), actions, session, setSession: () => {}, mobile }))

describe('滑动判定', () => {
  it.each<[string, number, number, Verdict]>([
    ['左滑淘汰', -1, 0, 'drop'], ['右滑保留', 1, 0, 'keep'], ['上滑高分', 0, -1, 'star']
  ])('%s：恰达阈值生效，差 1px 回弹', (_, x, y, verdict) => {
    expect(judgeSwipe(x * limit.x, y * limit.y, size)).toEqual({ verdict, progress: 1, commit: true })
    const short = judgeSwipe(x * (limit.x - 1), y * (limit.y - 1), size)
    expect(short.verdict).toBe(verdict)
    expect(short.commit).toBe(false)
    expect(short.progress).toBeLessThan(1)
  })
  it('原地点按与下滑没有裁决', () => {
    expect(judgeSwipe(0, 0, size)).toEqual({ verdict: null, progress: 0, commit: false })
    expect(judgeSwipe(0, 400, size)).toEqual({ verdict: null, progress: 0, commit: false })
    expect(judgeSwipe(60, 400, size).verdict).toBeNull()
  })
  it('斜向手势由位移更大的轴裁决，相等时算横向', () => {
    expect(judgeSwipe(-200, -150, size).verdict).toBe('drop')
    expect(judgeSwipe(200, 150, size).verdict).toBe('keep')
    expect(judgeSwipe(-150, -200, size).verdict).toBe('star')
    expect(judgeSwipe(150, -150, size).verdict).toBe('keep')
    // 副轴超阈值、主轴未超：不借副轴触发
    const tall = { w: 500, h: 200 }
    expect(swipeThreshold(tall)).toEqual({ x: 140, y: 72 })
    expect(judgeSwipe(100, -90, tall)).toMatchObject({ verdict: 'keep', commit: false })
  })
  it('阈值随卡片缩放并有上下限', () => {
    expect(swipeThreshold({ w: 100, h: 100 })).toEqual({ x: 72, y: 72 })
    expect(swipeThreshold({ w: 4000, h: 4000 })).toEqual({ x: 140, y: 140 })
    expect(limit.x).toBeCloseTo(98.28)
  })
  it('减少动态效果时拖动不位移、不旋转', () => {
    expect(dragTransform(120, -40, true)).toBe('none')
    expect(dragTransform(120, -40, false)).toBe('translate(120px, -40px) rotate(6deg)')
    expect(dragTransform(-9999, 0, false)).toContain('rotate(-12deg)')
  })
  it('飞出方向与裁决一致', () => {
    expect(exitTransform('drop')).toContain('translate(-130%')
    expect(exitTransform('keep')).toContain('translate(130%')
    expect(exitTransform('star')).toContain('-130%)')
  })
})

describe('键盘映射', () => {
  it('滑卡模式：← 淘汰 / → 保留 / ↑ 高分 / Z、退格撤销', () => {
    expect(blindKey({ key: 'ArrowLeft' }, true)).toEqual({ type: 'verdict', verdict: 'drop' })
    expect(blindKey({ key: 'ArrowRight' }, true)).toEqual({ type: 'verdict', verdict: 'keep' })
    expect(blindKey({ key: 'ArrowUp' }, true)).toEqual({ type: 'verdict', verdict: 'star' })
    for (const key of ['z', 'Z', 'Backspace']) expect(blindKey({ key }, true)).toEqual({ type: 'undo' })
  })
  it('桌面端：←/→ 仍切换方案，1–5 仍打分，↑ 记 5 分', () => {
    expect(blindKey({ key: 'ArrowLeft' }, false)).toEqual({ type: 'step', delta: -1 })
    expect(blindKey({ key: 'ArrowRight' }, false)).toEqual({ type: 'step', delta: 1 })
    expect(blindKey({ key: 'ArrowUp' }, false)).toEqual({ type: 'score', score: 5 })
    for (const n of [1, 2, 3, 4, 5]) for (const stacked of [true, false]) expect(blindKey({ key: String(n) }, stacked)).toEqual({ type: 'score', score: n })
  })
  it('带修饰键或无关按键不拦截', () => {
    expect(blindKey({ key: 'ArrowLeft', metaKey: true }, true)).toBeNull()
    expect(blindKey({ key: 'z', ctrlKey: true }, true)).toBeNull()
    expect(blindKey({ key: 'ArrowRight', altKey: true }, false)).toBeNull()
    for (const key of ['0', '6', 'ArrowDown', 'Enter', 'Tab', ' ']) expect(blindKey({ key }, true)).toBeNull()
  })
})

describe('撤销与推进', () => {
  it('撤销后会话与裁决前完全一致', () => {
    const before = make()
    const key = before.candidates[0].key
    const entry = undoEntry(before, key, 'drop')
    expect(undoScore(rate(before, key, VERDICTS.drop.score), entry)).toEqual(before)
  })
  it('恢复改判前的分数，保留之后点的标签', () => {
    const key = make().candidates[1].key
    const before = toggleTag(rate(make(), key, 3), key, '耐看')
    const after = toggleTag(rate(before, key, 5), key, '高级感')
    expect(currentRound(undoScore(after, undoEntry(before, key))).ratings[key]).toEqual({ score: 3, tags: ['耐看', '高级感'] })
    const fresh = toggleTag(rate(make(), key, 5), key, '太花')
    const undone = currentRound(undoScore(fresh, undoEntry(make(), key))).ratings[key]
    expect(undone).toEqual({ score: 0, tags: ['太花'] })
    expect(isRated(undone)).toBe(false)
  })
  it('跨轮与揭晓后的旧记录不改动会话', () => {
    let s = make()
    const entry = undoEntry(s, s.candidates[0].key)
    for (const c of s.candidates) s = rate(s, c.key, 4)
    s = advance(s)
    expect(undoScore(s, entry)).toBe(s)
    for (const k of currentRound(s).active) s = rate(s, k, 4)
    s = advance(s)
    expect(s.stage).toBe('reveal')
    expect(undoScore(s, entry)).toBe(s)
  })
  it('下一张：跳过已评、循环查找、全部评完返回长度', () => {
    let s = make(4)
    const [a, b, c, d] = currentRound(s).active
    expect(nextUnrated(currentRound(s), -1)).toBe(0)
    s = rate(rate(s, b, 1), d, 4)
    expect(nextUnrated(currentRound(s), 0)).toBe(2)
    expect(nextUnrated(currentRound(s), 2)).toBe(0)
    s = rate(rate(s, a, 5), c, 5)
    expect(nextUnrated(currentRound(s), 3)).toBe(4)
  })
  it('随机滑卡 + 连续撤销：回到初始会话，且全程能滑到揭晓', () => {
    const verdicts = Object.keys(VERDICTS) as Verdict[]
    for (let seed = 1; seed <= 100; seed++) {
      const rng = mulberry32(seed)
      let s = make(3 + (seed % 13))
      for (let steps = 0; s.stage !== 'reveal'; steps++) {
        expect(steps).toBeLessThan(10)
        const initial = s
        const log: UndoEntry[] = []
        const swipeAll = () => {
          for (let i = nextUnrated(currentRound(s), -1); i < currentRound(s).active.length; i = nextUnrated(currentRound(s), i)) {
            const key = currentRound(s).active[i], v = verdicts[Math.floor(rng() * 3)]
            log.push(undoEntry(s, key, v))
            s = rate(s, key, VERDICTS[v].score)
          }
        }
        swipeAll()
        while (log.length) s = undoScore(s, log.pop()!)
        expect(s).toEqual(initial)
        swipeAll()
        s = advance(s)
      }
      expect(shortlist(s).finalChoice).toBeTruthy()
    }
  })
})

describe('渲染与语义色', () => {
  const RAW = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|\b(?:bg|text|border|ring|fill|stroke)-(?:white|black|(?:red|green|blue|amber|yellow|gray|slate|zinc|neutral|rose|emerald)-\d+)/i
  /** key / iframe 地址里的 # 与颜色无关，只查 class 与 style */
  const paint = (html: string) => [...html.matchAll(/\s(?:class|style)="([^"]*)"/g)].map(m => m[1]).join('\n')

  it('手机端：当前卡 + 下一张真实样板页，三向按钮与撤销兜底', () => {
    const html = render(make(), true)
    expect(html.match(/data-card="current"/g)).toHaveLength(1)
    expect(html.match(/data-card="next"/g)).toHaveLength(1)
    for (const v of Object.values(VERDICTS)) expect(html).toContain(`aria-label="${v.label}，记 ${v.score} 分"`)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*撤销上一张/)
    expect(html).toContain('inert=""')
  })
  it('最后一张没有垫底卡片', () => {
    let s = make(4)
    for (const k of currentRound(s).active.slice(1)) s = rate(s, k, 4)
    const html = render(s, true)
    expect(html).toContain('data-card="current"')
    expect(html).not.toContain('data-card="next"')
  })
  it('桌面端不出现滑卡界面，保留上一个 / 下一个', () => {
    const html = render(make(), false)
    expect(html).not.toContain('data-swipe-deck')
    expect(html).toContain('上一个')
    expect(html).toContain('下一个')
  })
  it('SSR 输出与印章没有裸色', () => {
    const stamps = (Object.keys(VERDICTS) as Verdict[]).flatMap(verdict =>
      [0.5, 1].map(progress => renderToStaticMarkup(createElement(Stamp, { verdict, progress })))).join('')
    const out = paint(render(null, true) + render(make(), true) + render(make(3), true) + render(make(), false) + stamps)
    expect(out).toContain('bg-destructive')
    expect(out).toContain('bg-primary')
    expect(out).toContain('bg-warning')
    expect(out).not.toMatch(RAW)
    // 自证：断言本身能抓到裸色
    for (const bad of ['bg-red-500', 'text-white', 'color:#fff', 'rgba(0,0,0,.1)']) expect(bad).toMatch(RAW)
  })
  it('源码不引入手势 / 动画库', () => {
    const src = readFileSync(resolve(import.meta.dirname, '../src/shell/Blind.tsx'), 'utf8')
    const deps = [...src.matchAll(/from '([^'.][^']*)'/g)].map(m => m[1])
    expect(new Set(deps)).toEqual(new Set(['react', 'lucide-react']))
  })
})
