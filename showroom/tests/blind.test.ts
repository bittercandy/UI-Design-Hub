import { describe, expect, it } from 'vitest'
import { catalog, lookOf } from '../src/lib/catalog'
import { advance, canAdvance, choose, createSession, currentRound, rate, results, shortlist, toggleTag, type BlindSession } from '../src/lib/blind'
import { mulberry32, sampleDistinct } from '../src/lib/random'
import { dimDiff } from '../src/lib/distance'
import { check } from '../src/lib/rules'

const all = catalog.presets.map(lookOf)
const make = (seed = 7, looks = all) => createSession({ looks, seed, source: 'all', note: `全部 ${all.length} 套`, mode: 'light', now: '2026-12-15T00:00:00Z' })

function play(s: BlindSession, seed: number, maxSteps = 200) {
  const rng = mulberry32(seed)
  let steps = 0
  while (s.stage !== 'reveal') {
    if (++steps > maxSteps) throw new Error('deadlock')
    for (const k of currentRound(s).active) s = rate(s, k, 1 + Math.floor(rng() * 5))
    s = advance(s)
  }
  return s
}

describe('盲选状态机', () => {
  it('匿名化：方案 A…T，顺序由种子决定且可复现', () => {
    const a = make(1), b = make(1), c = make(2)
    expect(a.candidates.map(x => x.label)[0]).toBe('方案 A')
    expect(a.candidates.map(x => x.look.base)).toEqual(b.candidates.map(x => x.look.base))
    expect(a.candidates.map(x => x.look.base)).not.toEqual(c.candidates.map(x => x.look.base))
  })
  it('未全部评分不能进入下一轮', () => {
    let s = make()
    s = rate(s, s.candidates[0].key, 5)
    expect(canAdvance(s)).toBe(false)
    expect(advance(s)).toBe(s)
  })
  it('20 → 10 → 5 → 3 → 揭晓；候选总数守恒', () => {
    const s = play(make(), 42)
    expect(s.rounds.map(r => r.active.length)).toEqual([20, 10, 5, 3])
    expect(s.finalChoice).toBeTruthy()
    expect(s.candidates).toHaveLength(all.length)
    const rows = results(s)
    expect(rows).toHaveLength(all.length)
    expect(rows[0].final).toBe(true)
  })
  it('淘汰后半段：保留本轮高分', () => {
    let s = make(3, all.slice(0, 6))
    s.candidates.forEach((c, i) => { s = rate(s, c.key, i < 3 ? 5 : 1) })
    s = advance(s)
    expect(s.stage).toBe('final')
    expect(currentRound(s).active.sort()).toEqual(s.candidates.slice(0, 3).map(c => c.key).sort())
  })
  it('终选阶段可直接指定方案', () => {
    let s = make(5, all.slice(0, 3))
    expect(s.stage).toBe('final')
    s = choose(s, s.candidates[2].key)
    expect(s.stage).toBe('reveal')
    expect(s.finalChoice).toBe(s.candidates[2].key)
  })
  it('快捷标签切换并计入统计', () => {
    let s = make(9, all.slice(0, 4))
    const k = s.candidates[0].key
    s = toggleTag(s, k, '有质感'); s = toggleTag(s, k, '太挤'); s = toggleTag(s, k, '太挤')
    s = rate(s, k, 4)
    expect(currentRound(s).ratings[k]).toEqual({ score: 4, tags: ['有质感'] })
  })
  it('同种子回放 100% 一致，JSON 往返后可继续', () => {
    const a = play(make(11), 99), b = play(make(11), 99)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    const mid = JSON.parse(JSON.stringify(advance(play(make(11), 99)))) as BlindSession
    expect(mid.stage).toBe('reveal')
  })
  it('1000 局随机对局零崩溃、无死锁', () => {
    for (let i = 0; i < 1000; i++) {
      const n = 3 + (i % (all.length - 2))
      const s = play(make(i, all.slice(0, n)), i * 7 + 1)
      expect(s.stage).toBe('reveal')
      expect(currentRound(s).active.length).toBeLessThanOrEqual(3)
    }
  })
  it('shortlist.json 结构完整', () => {
    const s = play(make(), 5)
    const out = shortlist(s, '2026-12-15T01:00:00Z')
    expect(out.kind).toBe('ui-design-hub/shortlist')
    expect(out.rounds).toHaveLength(4)
    expect(out.finalists).toHaveLength(3)
    expect(out.finalChoice).toEqual(s.candidates.find(c => c.key === s.finalChoice)!.look)
    expect(out.candidates).toHaveLength(all.length)
  })
  it('随机抽样：合法且两两至少 2 维不同', () => {
    const rng = mulberry32(2026)
    for (const n of [8, 10, 12]) {
      const picks = sampleDistinct(n, ['light'], rng)
      expect(picks).toHaveLength(n)
      for (const p of picks) expect(check(p, ['light'])).toBeUndefined()
      for (const a of picks) for (const b of picks) if (a !== b) expect(dimDiff(a, b).length).toBeGreaterThanOrEqual(2)
    }
  })
})
